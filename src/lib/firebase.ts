import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DailyLog,
  FoodEntry,
  UnitSystem,
  UserBiometrics,
  UserProfile,
  WeightEntry,
} from '../types/app';
import { calculateTargets, todayIso } from '../utils/nutrition';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Ensure auth persistence gracefully falls back in restricted mobile/private WebViews
const authPersistenceReady: Promise<void> = (async () => {
  for (const mode of [browserLocalPersistence, browserSessionPersistence, inMemoryPersistence]) {
    try {
      await setPersistence(auth, mode);
      return;
    } catch {
      // Try next storage mode
    }
  }
})();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity verification
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// ---- Auth Helpers ----
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function describeFirebaseAuthError(err: any): string {
  const code = String(err?.code || '');
  if (code === 'auth/popup-blocked') {
    return 'Google Sign-In popup was blocked by your browser. Allow pop-ups for this site in your browser settings, then tap Retry Sign In.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in window was closed before finishing. Tap Sign In to try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while signing in. Check your connection and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This web address is not authorized for Google Sign-In yet. You can continue without logging in.';
  }
  if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
    return 'Google Sign-In is restricted in this browser view (for example, private browsing or an in-app browser). Open VitaVenture directly in Safari or Chrome, or continue without logging in.';
  }
  if (code === 'auth/internal-error') {
    return 'Google Sign-In hit a temporary error. Please tap Retry Sign In or continue without logging in.';
  }
  return err?.message || 'Sign-in could not be completed. Please try again.';
}

export function describeFirestoreSyncError(err: unknown): string {
  let raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error) raw = String(parsed.error);
  } catch {
    // not JSON
  }
  const lower = raw.toLowerCase();
  if (lower.includes('quota')) {
    return 'Cloud database daily limit reached. Continue in local mode or try again after midnight Pacific.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'Cannot reach the cloud right now. Tap Retry Sync or continue offline in local mode.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Cloud access was denied for this session. Tap Retry Sync, sign out and back in, or continue without logging in.';
  }
  return 'Unable to sync your profile right now. Tap Retry Sync or continue without logging in.';
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
  const code = String((err as any)?.code || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('permission') ||
    msg.includes('insufficient')
  );
}

export async function ensureFreshAuthToken(user: User, forceRefresh = false): Promise<void> {
  try {
    if (forceRefresh) {
      await user.reload().catch(() => {});
    }
    await user.getIdToken(forceRefresh);
  } catch (err) {
    console.warn('Could not refresh auth token:', err);
  }
}

async function withAuthRetry<T>(
  uid: string,
  operation: () => Promise<T>,
  retries = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const currentUser = auth.currentUser;
      if (
        attempt < retries &&
        currentUser &&
        currentUser.uid === uid &&
        isPermissionDeniedError(err)
      ) {
        await ensureFreshAuthToken(currentUser, true);
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export async function signInWithGoogle(): Promise<User> {
  // Call signInWithPopup synchronously (no await before it) so iOS Safari / mobile WebKit
  // preserves the tap user-gesture activation and does not block the Google popup.
  void authPersistenceReady;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureFreshAuthToken(cred.user, true);
    return cred.user;
  } catch (err: any) {
    const code = String(err?.code || '');
    if (
      code === 'auth/web-storage-unsupported' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await setPersistence(auth, inMemoryPersistence).catch(() => {});
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// ---- Default Data Builders ----
export function defaultBiometrics(): UserBiometrics {
  return {
    age: 28,
    sex: 'male',
    heightCm: 175,
    weightKg: 78,
    targetWeightKg: 72,
    activityLevel: 'moderate',
    paceKgPerWeek: 0.45,
    primaryGoal: 'fat_loss',
    dietStyle: 'balanced',
    mainObstacle: 'consistency',
    mealTiming: 'three_meals',
    stressLevel: 'moderate',
    accountability: 'rpg_rewards',
  };
}

export function buildEmptyDailyLog(uid: string, date: string): DailyLog {
  return {
    ownerId: uid,
    date,
    waterMl: 0,
    waterEvents: [],
    steps: 0,
    caloriesBurnedSteps: 0,
    caloriesIn: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    goalRewardsClaimed: {
      calories: false,
      protein: false,
      water: false,
      steps: false,
    },
  };
}

export function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'id';
}

function safeDateIso(value: string | undefined): string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayIso();
}

function clampNum(val: unknown, min: number, max: number, decimals = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  const clamped = Math.max(min, Math.min(max, n));
  if (decimals <= 0) return Math.round(clamped);
  const f = Math.pow(10, decimals);
  return Math.round(clamped * f) / f;
}

function sanitizeProfileUpdates(
  updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'createdAt' | 'updatedAt'>>
): Record<string, any> {
  const allowedKeys = new Set([
    'displayName',
    'photoURL',
    'unitSystem',
    'quizCompleted',
    'characterId',
    'characterXp',
    'xp',
    'level',
    'coins',
    'totalCoinsEarned',
    'streakDays',
    'bestStreak',
    'lastLogDate',
    'ownedAccessoryIds',
    'equipped',
    'unlockedAchievementIds',
    'stats',
    'biometrics',
    'targets',
  ]);
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(updates)) {
    if (!allowedKeys.has(key) || val === undefined) continue;
    if (key === 'displayName') {
      out[key] = (String(val || '').trim() || 'Explorer').slice(0, 80);
    } else if (key === 'photoURL') {
      out[key] = String(val || '').slice(0, 500);
    } else if (key === 'unitSystem') {
      out[key] = val === 'metric' ? 'metric' : 'imperial';
    } else if (key === 'quizCompleted') {
      out[key] = Boolean(val);
    } else if (key === 'characterId') {
      out[key] = sanitizeId(String(val || 'sproutling')).slice(0, 40);
    } else if (key === 'characterXp' && val && typeof val === 'object') {
      const nextMap: Record<string, number> = {};
      Object.entries(val as Record<string, unknown>)
        .slice(0, 40)
        .forEach(([k, v]) => {
          nextMap[sanitizeId(k).slice(0, 40)] = clampNum(v, 0, 10000000);
        });
      out[key] = nextMap;
    } else if (key === 'xp' || key === 'coins' || key === 'totalCoinsEarned') {
      out[key] = clampNum(val, 0, 10000000);
    } else if (key === 'level') {
      out[key] = clampNum(val, 1, 100);
    } else if (key === 'streakDays' || key === 'bestStreak') {
      out[key] = clampNum(val, 0, 10000);
    } else if (key === 'lastLogDate') {
      const s = String(val || '').slice(0, 10);
      out[key] = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
    } else if ((key === 'ownedAccessoryIds' || key === 'unlockedAchievementIds') && Array.isArray(val)) {
      out[key] = val
        .filter((x) => typeof x === 'string' && x.length > 0)
        .map((x) => String(x).slice(0, 60))
        .slice(0, 100);
    } else if (key === 'equipped' && val && typeof val === 'object') {
      const eq = val as Record<string, unknown>;
      out[key] = {
        head: String(eq.head || '').slice(0, 60),
        face: String(eq.face || '').slice(0, 60),
        neck: String(eq.neck || '').slice(0, 60),
        prop: String(eq.prop || '').slice(0, 60),
        aura: String(eq.aura || '').slice(0, 60),
      };
    } else if (key === 'stats' && val && typeof val === 'object') {
      const st = val as Record<string, unknown>;
      out[key] = {
        totalMealsLogged: clampNum(st.totalMealsLogged, 0, 1000000),
        totalBarcodeScans: clampNum(st.totalBarcodeScans, 0, 1000000),
        totalAiAnalyses: clampNum(st.totalAiAnalyses, 0, 1000000),
        totalSteps: clampNum(st.totalSteps, 0, 100000000),
        totalWaterMl: clampNum(st.totalWaterMl, 0, 100000000),
        daysHitCalorieGoal: clampNum(st.daysHitCalorieGoal, 0, 100000),
        daysHitProteinGoal: clampNum(st.daysHitProteinGoal, 0, 100000),
        daysHitWaterGoal: clampNum(st.daysHitWaterGoal, 0, 100000),
        daysHitStepGoal: clampNum(st.daysHitStepGoal, 0, 100000),
      };
    } else if (key === 'biometrics' && val && typeof val === 'object') {
      const b = val as Record<string, unknown>;
      const sex = b.sex === 'female' || b.sex === 'other' ? b.sex : 'male';
      out[key] = {
        age: clampNum(b.age, 13, 120),
        sex,
        heightCm: clampNum(b.heightCm, 100, 260, 1),
        weightKg: clampNum(b.weightKg, 25, 400, 2),
        targetWeightKg: clampNum(b.targetWeightKg, 25, 400, 2),
        activityLevel: (String(b.activityLevel || '').trim() || 'moderate').slice(0, 40),
        paceKgPerWeek: clampNum(b.paceKgPerWeek, 0, 1.5, 2),
        primaryGoal: (String(b.primaryGoal || '').trim() || 'fat_loss').slice(0, 40),
        dietStyle: (String(b.dietStyle || '').trim() || 'balanced').slice(0, 40),
        mainObstacle: (String(b.mainObstacle || '').trim() || 'consistency').slice(0, 60),
        mealTiming: (String(b.mealTiming || '').trim() || 'three_meals').slice(0, 40),
        stressLevel: (String(b.stressLevel || '').trim() || 'moderate').slice(0, 40),
        accountability: (String(b.accountability || '').trim() || 'rpg_rewards').slice(0, 40),
      };
    } else if (key === 'targets' && val && typeof val === 'object') {
      const t = val as Record<string, unknown>;
      out[key] = {
        calories: clampNum(t.calories, 800, 10000),
        proteinG: clampNum(t.proteinG, 20, 600),
        carbsG: clampNum(t.carbsG, 0, 1200),
        fatG: clampNum(t.fatG, 15, 400),
        fiberG: clampNum(t.fiberG, 5, 150),
        waterMl: clampNum(t.waterMl, 500, 10000),
        steps: clampNum(t.steps, 1000, 50000),
        sodiumMg: clampNum(t.sodiumMg, 500, 10000),
        potassiumMg: clampNum(t.potassiumMg, 500, 10000),
        calciumMg: clampNum(t.calciumMg, 200, 5000),
        ironMg: clampNum(t.ironMg, 1, 100, 1),
        vitaminAMcg: clampNum(t.vitaminAMcg, 100, 5000),
        vitaminCMg: clampNum(t.vitaminCMg, 10, 2000),
        vitaminDMcg: clampNum(t.vitaminDMcg, 1, 200, 1),
        vitaminEMg: clampNum(t.vitaminEMg ?? 15, 1, 1000, 1),
        vitaminKMcg: clampNum(t.vitaminKMcg ?? 100, 10, 1000, 1),
        thiaminMg: clampNum(t.thiaminMg ?? 1.2, 0.1, 100, 2),
        riboflavinMg: clampNum(t.riboflavinMg ?? 1.3, 0.1, 100, 2),
        niacinMg: clampNum(t.niacinMg ?? 15, 1, 200, 1),
        pantothenicMg: clampNum(t.pantothenicMg ?? 5, 0.5, 500, 1),
        vitaminB6Mg: clampNum(t.vitaminB6Mg ?? 1.3, 0.1, 100, 2),
        folateMcg: clampNum(t.folateMcg, 50, 2000),
        vitaminB12Mcg: clampNum(t.vitaminB12Mcg, 0.5, 100, 1),
        cholineMg: clampNum(t.cholineMg ?? 480, 50, 3500),
        magnesiumMg: clampNum(t.magnesiumMg, 50, 2000),
        phosphorusMg: clampNum(t.phosphorusMg ?? 700, 100, 4000),
        zincMg: clampNum(t.zincMg, 1, 100, 1),
        copperMg: clampNum(t.copperMg ?? 0.9, 0.1, 20, 2),
        manganeseMg: clampNum(t.manganeseMg ?? 2.0, 0.2, 20, 2),
        seleniumMcg: clampNum(t.seleniumMcg ?? 55, 10, 400, 1),
        omega3G: clampNum(t.omega3G ?? 1.4, 0.1, 20, 2),
      };
    }
  }
  return out;
}

// ---- Firestore CRUD Operations ----
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await withAuthRetry(uid, () => getDoc(doc(db, 'users', uid)), 2);
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    if (isPermissionDeniedError(error) && auth.currentUser?.uid === uid) {
      try {
        await ensureFreshAuthToken(auth.currentUser, true);
        const snap = await getDocFromServer(doc(db, 'users', uid));
        return snap.exists() ? (snap.data() as UserProfile) : null;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, path);
      }
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createInitialProfile(
  user: User,
  unitSystem: UnitSystem = 'imperial'
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const safeUnit: UnitSystem = unitSystem === 'metric' ? 'metric' : 'imperial';
  const bio = defaultBiometrics();
  // Omit optional `characterXp` on initial create so the document matches the core
  // required schema in firebase-blueprint.json and firestore.rules (getCharacterXp
  // seamlessly falls back to `xp` for the active character).
  const profile: UserProfile = {
    uid: user.uid,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Explorer').slice(0, 80),
    email: (user.email || '').slice(0, 160),
    photoURL: (user.photoURL || '').slice(0, 500),
    unitSystem: safeUnit,
    quizCompleted: false,
    characterId: 'sproutling',
    xp: 0,
    level: 1,
    coins: 200, // Starter welcome purse so users can explore the shop early
    totalCoinsEarned: 200,
    streakDays: 0,
    bestStreak: 0,
    lastLogDate: '',
    ownedAccessoryIds: [],
    equipped: {
      head: '',
      face: '',
      neck: '',
      prop: '',
      aura: '',
    },
    unlockedAchievementIds: [],
    stats: {
      totalMealsLogged: 0,
      totalBarcodeScans: 0,
      totalAiAnalyses: 0,
      totalSteps: 0,
      totalWaterMl: 0,
      daysHitCalorieGoal: 0,
      daysHitProteinGoal: 0,
      daysHitWaterGoal: 0,
      daysHitStepGoal: 0,
    },
    biometrics: bio,
    targets: calculateTargets(bio),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid), profile);
    return { ...profile };
  } catch (error) {
    // If another tab created the profile or the auth token was still propagating, refresh & retry once
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('permission') || msg.includes('insufficient')) {
      try {
        await ensureFreshAuthToken(user, true);
        const existingSnap = await getDoc(doc(db, 'users', user.uid));
        if (existingSnap.exists()) {
          return existingSnap.data() as UserProfile;
        }
        await new Promise((r) => setTimeout(r, 400));
        await setDoc(doc(db, 'users', user.uid), {
          ...profile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ...profile };
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `users/${uid}`;
  const cleanUpdates = sanitizeProfileUpdates(updates);
  if (Object.keys(cleanUpdates).length === 0) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if ((msg.includes('permission') || msg.includes('insufficient')) && auth.currentUser?.uid === uid) {
      try {
        await ensureFreshAuthToken(auth.currentUser, true);
        await updateDoc(doc(db, 'users', uid), {
          ...cleanUpdates,
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getOrCreateDailyLog(uid: string, date: string): Promise<DailyLog> {
  const path = `users/${uid}/logs/${date}`;
  try {
    const ref = doc(db, 'users', uid, 'logs', date);
    const snap = await withAuthRetry(uid, () => getDoc(ref), 1);
    if (snap.exists()) return snap.data() as DailyLog;
    return buildEmptyDailyLog(uid, date);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// Serialize daily log writes per user+date so rapid water/step taps never race between setDoc & updateDoc
const dailyLogWriteQueue = new Map<string, Promise<void>>();

export async function saveDailyLog(uid: string, log: DailyLog): Promise<void> {
  const safeDate = safeDateIso(log.date);
  const path = `users/${uid}/logs/${safeDate}`;
  const queueKey = `${uid}:${safeDate}`;
  const previous = dailyLogWriteQueue.get(queueKey) ?? Promise.resolve();

  const task = previous
    .catch(() => {})
    .then(async () => {
      const ref = doc(db, 'users', uid, 'logs', safeDate);
      try {
        const existing = await getDoc(ref);
        const boundedEvents = (Array.isArray(log.waterEvents) ? log.waterEvents : [])
          .filter((ev) => ev && typeof ev === 'object')
          .slice(-30)
          .map((ev) => ({
            id: sanitizeId(String(ev.id || `w_${Date.now()}`)).slice(0, 60),
            ml: clampNum(ev.ml, 0, 25000),
            label: String(ev.label || 'Water').slice(0, 40),
            time: String(ev.time || '').slice(0, 20),
          }));
        const payload = {
          ownerId: uid,
          date: safeDate,
          waterMl: clampNum(log.waterMl, 0, 25000),
          waterEvents: boundedEvents,
          steps: clampNum(log.steps, 0, 200000),
          caloriesBurnedSteps: clampNum(log.caloriesBurnedSteps, 0, 20000),
          caloriesIn: clampNum(log.caloriesIn, 0, 50000),
          proteinG: clampNum(log.proteinG, 0, 2000, 1),
          carbsG: clampNum(log.carbsG, 0, 5000, 1),
          fatG: clampNum(log.fatG, 0, 2000, 1),
          fiberG: clampNum(log.fiberG, 0, 500, 1),
          goalRewardsClaimed: {
            calories: Boolean(log.goalRewardsClaimed?.calories),
            protein: Boolean(log.goalRewardsClaimed?.protein),
            water: Boolean(log.goalRewardsClaimed?.water),
            steps: Boolean(log.goalRewardsClaimed?.steps),
          },
          updatedAt: serverTimestamp(),
        };

        if (existing.exists()) {
          await withAuthRetry(uid, () => updateDoc(ref, payload), 1);
        } else {
          await withAuthRetry(uid, () => setDoc(ref, { ...payload, createdAt: serverTimestamp() }), 1);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    });

  dailyLogWriteQueue.set(queueKey, task);
  try {
    await task;
  } finally {
    if (dailyLogWriteQueue.get(queueKey) === task) {
      dailyLogWriteQueue.delete(queueKey);
    }
  }
}

export async function getRecentDailyLogs(uid: string, count = 7): Promise<DailyLog[]> {
  const path = `users/${uid}/logs`;
  try {
    // Single-field orderBy('date') never drops recent days and requires no composite index
    const q = query(
      collection(db, 'users', uid, 'logs'),
      orderBy('date', 'desc'),
      limit(count)
    );
    const snap = await withAuthRetry(uid, () => getDocs(q), 1);
    return snap.docs
      .map((d) => d.data() as DailyLog)
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getFoodEntriesForDate(uid: string, date: string): Promise<FoodEntry[]> {
  const path = `users/${uid}/foodEntries`;
  const safeDate = safeDateIso(date);
  try {
    // Single-field equality on date returns all entries for the day even past 250 total logs
    const q = query(
      collection(db, 'users', uid, 'foodEntries'),
      where('date', '==', safeDate),
      limit(250)
    );
    const snap = await withAuthRetry(uid, () => getDocs(q), 1);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as FoodEntry) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFoodEntry(uid: string, entry: Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<FoodEntry> {
  const entryId = sanitizeId(`food_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `users/${uid}/foodEntries/${entryId}`;
  const validMeals = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
  const validSources = ['ai_text', 'ai_photo', 'usda_search', 'barcode', 'manual'] as const;
  const mealType = validMeals.includes(entry.mealType) ? entry.mealType : 'lunch';
  const source = validSources.includes(entry.source) ? entry.source : 'manual';
  const docData: FoodEntry = {
    ownerId: uid,
    date: safeDateIso(entry.date),
    mealType,
    source,
    name: (String(entry.name || '').trim() || 'Food').slice(0, 160),
    brand: String(entry.brand || '').trim().slice(0, 120),
    servingLabel: (String(entry.servingLabel || '').trim() || '1 serving').slice(0, 80),
    servingGrams: clampNum(entry.servingGrams, 0, 10000),
    servings: clampNum(entry.servings || 1, 0.01, 100, 2),
    barcode: String(entry.barcode || '').trim().slice(0, 40),
    calories: clampNum(entry.calories, 0, 20000),
    proteinG: clampNum(entry.proteinG, 0, 1000, 1),
    carbsG: clampNum(entry.carbsG, 0, 2000, 1),
    fatG: clampNum(entry.fatG, 0, 1000, 1),
    fiberG: clampNum(entry.fiberG, 0, 500, 1),
    sugarG: clampNum(entry.sugarG, 0, 1000, 1),
    saturatedFatG: clampNum(entry.saturatedFatG, 0, 500, 1),
    cholesterolMg: clampNum(entry.cholesterolMg, 0, 5000, 1),
    micros: {
      sodiumMg: clampNum(entry.micros?.sodiumMg, 0, 50000, 1),
      potassiumMg: clampNum(entry.micros?.potassiumMg, 0, 50000, 1),
      calciumMg: clampNum(entry.micros?.calciumMg, 0, 20000, 1),
      ironMg: clampNum(entry.micros?.ironMg, 0, 1000, 1),
      vitaminAMcg: clampNum(entry.micros?.vitaminAMcg, 0, 50000, 1),
      vitaminCMg: clampNum(entry.micros?.vitaminCMg, 0, 10000, 1),
      vitaminDMcg: clampNum(entry.micros?.vitaminDMcg, 0, 1000, 1),
      vitaminEMg: clampNum(entry.micros?.vitaminEMg, 0, 5000, 2),
      vitaminKMcg: clampNum(entry.micros?.vitaminKMcg, 0, 5000, 1),
      thiaminMg: clampNum(entry.micros?.thiaminMg, 0, 500, 2),
      riboflavinMg: clampNum(entry.micros?.riboflavinMg, 0, 500, 2),
      niacinMg: clampNum(entry.micros?.niacinMg, 0, 1000, 2),
      pantothenicMg: clampNum(entry.micros?.pantothenicMg, 0, 1000, 2),
      vitaminB6Mg: clampNum(entry.micros?.vitaminB6Mg, 0, 500, 2),
      folateMcg: clampNum(entry.micros?.folateMcg, 0, 10000, 1),
      vitaminB12Mcg: clampNum(entry.micros?.vitaminB12Mcg, 0, 1000, 2),
      cholineMg: clampNum(entry.micros?.cholineMg, 0, 10000, 1),
      magnesiumMg: clampNum(entry.micros?.magnesiumMg, 0, 10000, 1),
      phosphorusMg: clampNum(entry.micros?.phosphorusMg, 0, 10000, 1),
      zincMg: clampNum(entry.micros?.zincMg, 0, 1000, 2),
      copperMg: clampNum(entry.micros?.copperMg, 0, 100, 2),
      manganeseMg: clampNum(entry.micros?.manganeseMg, 0, 100, 2),
      seleniumMcg: clampNum(entry.micros?.seleniumMcg, 0, 2000, 1),
      omega3G: clampNum(entry.micros?.omega3G, 0, 100, 2),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await withAuthRetry(uid, () => setDoc(doc(db, 'users', uid, 'foodEntries', entryId), docData), 1);
    return { ...docData, id: entryId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFoodEntry(
  uid: string,
  entryId: string,
  updates: Partial<
    Pick<
      FoodEntry,
      | 'date'
      | 'mealType'
      | 'name'
      | 'brand'
      | 'servingLabel'
      | 'servingGrams'
      | 'servings'
      | 'calories'
      | 'proteinG'
      | 'carbsG'
      | 'fatG'
      | 'fiberG'
      | 'sugarG'
      | 'saturatedFatG'
      | 'cholesterolMg'
      | 'micros'
    >
  >
): Promise<void> {
  const path = `users/${uid}/foodEntries/${entryId}`;
  const validMeals = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
  const payload: Record<string, any> = { updatedAt: serverTimestamp() };
  if (updates.date !== undefined) payload.date = safeDateIso(updates.date);
  if (updates.mealType !== undefined) {
    payload.mealType = validMeals.includes(updates.mealType) ? updates.mealType : 'lunch';
  }
  if (updates.name !== undefined) payload.name = (String(updates.name || '').trim() || 'Food').slice(0, 160);
  if (updates.brand !== undefined) payload.brand = String(updates.brand || '').trim().slice(0, 120);
  if (updates.servingLabel !== undefined) {
    payload.servingLabel = (String(updates.servingLabel || '').trim() || '1 serving').slice(0, 80);
  }
  if (updates.servingGrams !== undefined) payload.servingGrams = clampNum(updates.servingGrams, 0, 10000);
  if (updates.servings !== undefined) payload.servings = clampNum(updates.servings, 0.01, 100, 2);
  if (updates.calories !== undefined) payload.calories = clampNum(updates.calories, 0, 20000);
  if (updates.proteinG !== undefined) payload.proteinG = clampNum(updates.proteinG, 0, 1000, 1);
  if (updates.carbsG !== undefined) payload.carbsG = clampNum(updates.carbsG, 0, 2000, 1);
  if (updates.fatG !== undefined) payload.fatG = clampNum(updates.fatG, 0, 1000, 1);
  if (updates.fiberG !== undefined) payload.fiberG = clampNum(updates.fiberG, 0, 500, 1);
  if (updates.sugarG !== undefined) payload.sugarG = clampNum(updates.sugarG, 0, 1000, 1);
  if (updates.saturatedFatG !== undefined) payload.saturatedFatG = clampNum(updates.saturatedFatG, 0, 500, 1);
  if (updates.cholesterolMg !== undefined) payload.cholesterolMg = clampNum(updates.cholesterolMg, 0, 5000, 1);
  if (updates.micros !== undefined) {
    payload.micros = {
      sodiumMg: clampNum(updates.micros?.sodiumMg, 0, 50000, 1),
      potassiumMg: clampNum(updates.micros?.potassiumMg, 0, 50000, 1),
      calciumMg: clampNum(updates.micros?.calciumMg, 0, 20000, 1),
      ironMg: clampNum(updates.micros?.ironMg, 0, 1000, 1),
      vitaminAMcg: clampNum(updates.micros?.vitaminAMcg, 0, 50000, 1),
      vitaminCMg: clampNum(updates.micros?.vitaminCMg, 0, 10000, 1),
      vitaminDMcg: clampNum(updates.micros?.vitaminDMcg, 0, 1000, 1),
      vitaminEMg: clampNum(updates.micros?.vitaminEMg, 0, 5000, 2),
      vitaminKMcg: clampNum(updates.micros?.vitaminKMcg, 0, 5000, 1),
      thiaminMg: clampNum(updates.micros?.thiaminMg, 0, 500, 2),
      riboflavinMg: clampNum(updates.micros?.riboflavinMg, 0, 500, 2),
      niacinMg: clampNum(updates.micros?.niacinMg, 0, 1000, 2),
      pantothenicMg: clampNum(updates.micros?.pantothenicMg, 0, 1000, 2),
      vitaminB6Mg: clampNum(updates.micros?.vitaminB6Mg, 0, 500, 2),
      folateMcg: clampNum(updates.micros?.folateMcg, 0, 10000, 1),
      vitaminB12Mcg: clampNum(updates.micros?.vitaminB12Mcg, 0, 1000, 2),
      cholineMg: clampNum(updates.micros?.cholineMg, 0, 10000, 1),
      magnesiumMg: clampNum(updates.micros?.magnesiumMg, 0, 10000, 1),
      phosphorusMg: clampNum(updates.micros?.phosphorusMg, 0, 10000, 1),
      zincMg: clampNum(updates.micros?.zincMg, 0, 1000, 2),
      copperMg: clampNum(updates.micros?.copperMg, 0, 100, 2),
      manganeseMg: clampNum(updates.micros?.manganeseMg, 0, 100, 2),
      seleniumMcg: clampNum(updates.micros?.seleniumMcg, 0, 2000, 1),
      omega3G: clampNum(updates.micros?.omega3G, 0, 100, 2),
    };
  }
  try {
    await withAuthRetry(uid, () => updateDoc(doc(db, 'users', uid, 'foodEntries', entryId), payload), 1);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFoodEntry(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/foodEntries/${entryId}`;
  try {
    await withAuthRetry(uid, () => deleteDoc(doc(db, 'users', uid, 'foodEntries', entryId)), 1);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getWeightEntries(uid: string, count = 30): Promise<WeightEntry[]> {
  const path = `users/${uid}/weights`;
  try {
    // Single-field orderBy('date') never drops recent weigh-ins and requires no composite index
    const q = query(
      collection(db, 'users', uid, 'weights'),
      orderBy('date', 'desc'),
      limit(count)
    );
    const snap = await withAuthRetry(uid, () => getDocs(q), 1);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as WeightEntry) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addWeightEntry(uid: string, weightKg: number, note = '', date = todayIso()): Promise<WeightEntry> {
  const safeDate = safeDateIso(date);
  const entryId = sanitizeId(`w_${safeDate}_${Date.now()}`);
  const path = `users/${uid}/weights/${entryId}`;
  const docData: WeightEntry = {
    ownerId: uid,
    date: safeDate,
    weightKg: clampNum(weightKg, 20, 400, 2),
    note: String(note || '').slice(0, 200),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await withAuthRetry(uid, () => setDoc(doc(db, 'users', uid, 'weights', entryId), docData), 1);
    return { ...docData, id: entryId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
