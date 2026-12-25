import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Activity,
  Coins,
  Footprints,
  Home,
  LogIn,
  LogOut,
  Plus,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  addFoodEntry,
  addWeightEntry,
  auth,
  createInitialProfile,
  deleteFoodEntry,
  describeFirebaseAuthError,
  describeFirestoreSyncError,
  ensureFreshAuthToken,
  getFoodEntriesForDate,
  getOrCreateDailyLog,
  getRecentDailyLogs,
  getUserProfile,
  getWeightEntries,
  saveDailyLog,
  signInWithGoogle,
  signOutUser,
  updateFoodEntry,
  updateUserProfileFields,
} from './lib/firebase';
import {
  addLocalFoodEntry,
  addLocalWeightEntry,
  clearLocalGuestData,
  createLocalGuestProfile,
  deleteLocalFoodEntry,
  getLocalFoodEntriesForDate,
  getLocalGuestSnapshot,
  getLocalProfile,
  getLocalRecentDailyLogs,
  getLocalWeightEntries,
  getOrCreateLocalDailyLog,
  hasLocalGuestProgress,
  isGuestModeActive,
  saveLocalDailyLog,
  setGuestModeActive,
  updateLocalFoodEntry,
  updateLocalProfileFields,
} from './lib/localStore';
import {
  AccessoryItem,
  AccessorySlot,
  DailyLog,
  FoodEntry,
  MealType,
  UnitSystem,
  UserBiometrics,
  UserProfile,
  UserTargets,
  WeightEntry,
} from './types/app';
import { ACHIEVEMENTS } from './data/achievements';
import { getActiveHoliday, HOLIDAY_COLLECTIONS, isAccessoryAvailableForPurchase } from './data/accessories';
import { getCharacterById } from './data/characters';
import {
  estimateStepCalories,
  getCharacterLevel,
  getCharacterXp,
  getEvolutionTier,
  levelFromXp,
  MAX_CHARACTER_LEVEL,
  shiftDateIso,
  sumFoodEntries,
  todayIso,
} from './utils/nutrition';
import { BrandLogo } from './components/BrandLogo';
import { CharacterAvatar } from './components/CharacterAvatar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PocketStepOverlay } from './components/PocketStepOverlay';
import { useAutoStepTracker } from './hooks/useAutoStepTracker';

const DashboardPage = lazy(() =>
  import('./components/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ActivityPage = lazy(() =>
  import('./components/ActivityPage').then((m) => ({ default: m.ActivityPage }))
);
const ItemShopPage = lazy(() =>
  import('./components/ItemShopPage').then((m) => ({ default: m.ItemShopPage }))
);
const ProfilePage = lazy(() =>
  import('./components/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const PersonalityQuizModal = lazy(() =>
  import('./components/PersonalityQuizModal').then((m) => ({ default: m.PersonalityQuizModal }))
);
const FoodLoggerModal = lazy(() =>
  import('./components/FoodLoggerModal').then((m) => ({ default: m.FoodLoggerModal }))
);

type NavTab = 'dashboard' | 'activity' | 'shop' | 'profile';

const SHOWCASE_PRESETS = [
  { holiday: 'christmas', characterId: 'sproutling', label: 'Christmas Edition', equipped: { head: 'xmas_santa_hat', neck: 'xmas_scarf', prop: 'xmas_candy_cane', aura: 'xmas_snow_aura' } },
  { holiday: 'hanukkah', characterId: 'current', label: 'Hanukkah Edition', equipped: { head: 'han_star_kippah', neck: 'han_sapphire_scarf', prop: 'han_menorah_prop', aura: 'han_lights_aura' } },
  { holiday: 'new_years', characterId: 'helios', label: "New Year's Edition", equipped: { head: 'ny_top_hat', face: 'ny_party_shades', prop: 'ny_sparkler', aura: 'ny_fireworks_aura' } },
  { holiday: 'lunar_new_year', characterId: 'ember', label: 'Lunar New Year Edition', equipped: { head: 'lny_dragon_crown', neck: 'lny_silk_collar', prop: 'lny_paper_lantern', aura: 'lny_lantern_aura' } },
  { holiday: 'valentines', characterId: 'coral', label: "Valentine's Edition", equipped: { head: 'val_heart_bopper', face: 'val_heart_shades', neck: 'val_cupid_bow', prop: 'val_bouquet', aura: 'val_hearts_aura' } },
  { holiday: 'st_patricks', characterId: 'clover', label: "St. Patrick's Edition", equipped: { head: 'sp_leprechaun_hat', face: 'sp_clover_shades', prop: 'sp_gold_pot', aura: 'sp_rainbow_aura' } },
  { holiday: 'easter', characterId: 'coral', label: 'Easter Edition', equipped: { head: 'ea_bunny_ears', neck: 'ea_pastel_bow', prop: 'ea_egg_basket', aura: 'ea_meadow_aura' } },
  { holiday: 'earth_day', characterId: 'sage', label: 'Earth Day Edition', equipped: { head: 'ed_sprout_crown', neck: 'ed_moss_cape', prop: 'ed_sapling', aura: 'ed_bloom_aura' } },
  { holiday: 'cinco_de_mayo', characterId: 'mossback', label: 'Cinco de Mayo Edition', equipped: { head: 'cm_sombrero', neck: 'cm_serape_scarf', prop: 'cm_maraca', aura: 'cm_papel_aura' } },
  { holiday: 'fourth_of_july', characterId: 'drift', label: '4th of July Edition', equipped: { head: 'jul_star_hat', face: 'jul_aviator_shades', prop: 'jul_rocket_pop', aura: 'jul_burst_aura' } },
  { holiday: 'summer_solstice', characterId: 'lagoon', label: 'Summer Festival Edition', equipped: { head: 'sum_sun_hat', face: 'sum_ocean_shades', neck: 'sum_flower_lei', prop: 'sum_surfboard', aura: 'sum_sunbeam_aura' } },
  { holiday: 'halloween', characterId: 'dusk', label: 'Halloween Edition', equipped: { head: 'hal_witch_hat', face: 'hal_bat_mask', neck: 'hal_vampire_cape', prop: 'hal_pumpkin_pail', aura: 'hal_mist_aura' } },
  { holiday: 'diwali', characterId: 'orion', label: 'Diwali Edition', equipped: { head: 'diw_royal_turban', neck: 'diw_gold_shawl', prop: 'diw_diya_lamp', aura: 'diw_rangoli_aura' } },
  { holiday: 'thanksgiving', characterId: 'mossback', label: 'Thanksgiving Edition', equipped: { head: 'tg_pilgrim_hat', neck: 'tg_plaid_scarf', prop: 'tg_cornucopia', aura: 'tg_leaves_aura' } },
];

const SEASONAL_HOLIDAY_COUNT = Object.keys(HOLIDAY_COLLECTIONS).filter((k) => k !== 'everyday').length;

function VitaVentureApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [dailyLog, setDailyLog] = useState<DailyLog | null>(null);
  const [foodEntries, setFoodEntries] = useState<FoodEntry[]>([]);
  const [recentLogs, setRecentLogs] = useState<DailyLog[]>([]);
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showQuiz, setShowQuiz] = useState(false);
  const [loggerState, setLoggerState] = useState<{ meal: MealType; tab: 'ai' | 'usda' | 'barcode' | 'manual' } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingMerge, setPendingMerge] = useState<boolean>(false);
  const [mergingGuest, setMergingGuest] = useState<boolean>(false);
  const [guestBannerDismissed, setGuestBannerDismissed] = useState<boolean>(false);
  const pendingHealthSyncRef = useRef<{ steps: number; source: string } | null>(null);
  const syncInFlightRef = useRef<boolean>(false);
  const dateLoadSeqRef = useRef<number>(0);
  const profileRef = useRef<UserProfile | null>(null);
  const dailyLogRef = useRef<DailyLog | null>(null);
  const foodEntriesRef = useRef<FoodEntry[]>([]);
  const knownTodayRef = useRef<string>(todayIso());
  const stepFlushTimerRef = useRef<number | null>(null);
  const unsyncedStepDeltaRef = useRef<number>(0);
  const [showcaseIndex, setShowcaseIndex] = useState(() => {
    const active = getActiveHoliday();
    const idx = SHOWCASE_PRESETS.findIndex((p) => p.holiday === active);
    return idx >= 0 ? idx : 0;
  });

  const toastTimerRef = useRef<number | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    dailyLogRef.current = dailyLog;
  }, [dailyLog]);

  useEffect(() => {
    foodEntriesRef.current = foodEntries;
  }, [foodEntries]);

  // Rotate holiday showcase preview on sign-in screen
  useEffect(() => {
    if (firebaseUser || guestMode) return;
    const id = window.setInterval(() => {
      setShowcaseIndex((i) => (i + 1) % SHOWCASE_PRESETS.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [firebaseUser, guestMode]);

  const loadLocalGuestSession = useCallback(() => {
    let p = getLocalProfile();
    if (!p) {
      p = createLocalGuestProfile('imperial');
    }
    const today = todayIso();
    const log = getOrCreateLocalDailyLog(today);
    const entries = getLocalFoodEntriesForDate(today);
    const logs35 = getLocalRecentDailyLogs(35);
    const weights = getLocalWeightEntries(60);
    profileRef.current = p;
    dailyLogRef.current = log;
    foodEntriesRef.current = entries;
    setGuestMode(true);
    setGuestModeActive(true);
    setProfile(p);
    setDailyLog(log);
    setFoodEntries(entries);
    setRecentLogs(logs35.length > 0 ? logs35 : [log]);
    setWeightEntries(weights);
    if (!p.quizCompleted) {
      setShowQuiz(true);
    }
  }, []);

  // Cloud profile loader (reusable for onAuthStateChanged + Retry Sync button)
  const syncCloudProfile = useCallback(
    async (user: User, forceTokenRefresh = false) => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      const upgradingFromGuest = profileRef.current?.uid === 'guest_local' || isGuestModeActive();
      setAuthError(null);
      setLoadingProfile(true);
      try {
        await ensureFreshAuthToken(user, forceTokenRefresh || upgradingFromGuest);
        const guestSnap = getLocalGuestSnapshot();
        const hasGuestData = hasLocalGuestProgress(guestSnap);
        let p: UserProfile | null = null;
        try {
          p = await getUserProfile(user.uid);
        } catch (readErr) {
          const msg = readErr instanceof Error ? readErr.message.toLowerCase() : String(readErr).toLowerCase();
          if (msg.includes('permission') || msg.includes('insufficient')) {
            await ensureFreshAuthToken(user, true);
            p = await getUserProfile(user.uid);
          } else {
            throw readErr;
          }
        }
        if (!p) {
          p = await createInitialProfile(user, guestSnap.profile?.unitSystem || 'imperial');
          if (hasGuestData && guestSnap.profile) {
            try {
              const local = guestSnap.profile;
              const safeCharId = getCharacterById(local.characterId).id;
              const migrated = {
                unitSystem: local.unitSystem,
                quizCompleted: local.quizCompleted,
                characterId: safeCharId,
                characterXp: local.characterXp ?? { [safeCharId]: local.xp },
                xp: local.xp,
                level: local.level,
                coins: local.coins,
                totalCoinsEarned: local.totalCoinsEarned,
                streakDays: local.streakDays,
                bestStreak: local.bestStreak,
                lastLogDate: local.lastLogDate,
                ownedAccessoryIds: local.ownedAccessoryIds,
                equipped: local.equipped,
                unlockedAchievementIds: local.unlockedAchievementIds,
                stats: local.stats,
                biometrics: local.biometrics,
                targets: local.targets,
              };
              await updateUserProfileFields(user.uid, migrated);
              const logList = Object.values(guestSnap.logs || {});
              await Promise.allSettled([
                ...logList.map((lg) => saveDailyLog(user.uid, { ...lg, ownerId: user.uid })),
                ...guestSnap.foodEntries.map((fe) => {
                  const { id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = fe;
                  return addFoodEntry(user.uid, rest);
                }),
                ...guestSnap.weights.map((we) =>
                  addWeightEntry(user.uid, we.weightKg, we.note || '', we.date)
                ),
              ]);
              clearLocalGuestData();
              p = { ...p, ...migrated };
              notify('Signed in! Local progress has been synced to your account.');
            } catch (migErr) {
              console.warn('Partial guest migration skipped:', migErr);
              notify('Signed in! Some local items could not be migrated.');
            }
          } else {
            clearLocalGuestData();
          }
        } else if (hasGuestData) {
          // Existing cloud account also has unsynced local guest progress — let user choose
          setPendingMerge(true);
        } else if (upgradingFromGuest) {
          clearLocalGuestData();
        }
        setGuestMode(false);
        setGuestModeActive(false);
        profileRef.current = p;
        setProfile(p);
        if (!p.quizCompleted) {
          setShowQuiz(true);
        } else {
          setShowQuiz(false);
        }
        const today = todayIso();
        setSelectedDate(today);
        const [log, entries, logs7, weights] = await Promise.all([
          getOrCreateDailyLog(user.uid, today).catch((e) => {
            console.warn('Daily log fallback:', e);
            return {
              ownerId: user.uid,
              date: today,
              waterMl: 0,
              waterEvents: [],
              steps: 0,
              caloriesBurnedSteps: 0,
              caloriesIn: 0,
              proteinG: 0,
              carbsG: 0,
              fatG: 0,
              fiberG: 0,
              goalRewardsClaimed: { calories: false, protein: false, water: false, steps: false },
            };
          }),
          getFoodEntriesForDate(user.uid, today).catch((e) => {
            console.warn('Food entries fallback:', e);
            return [];
          }),
          getRecentDailyLogs(user.uid, 35).catch((e) => {
            console.warn('Recent logs fallback:', e);
            return [];
          }),
          getWeightEntries(user.uid, 60).catch((e) => {
            console.warn('Weights fallback:', e);
            return [];
          }),
        ]);
        dailyLogRef.current = log;
        foodEntriesRef.current = entries;
        setDailyLog(log);
        setFoodEntries(entries);
        setRecentLogs(logs7.length > 0 ? logs7 : [log]);
        setWeightEntries(weights);
      } catch (err: unknown) {
        console.error(err);
        setAuthError(describeFirestoreSyncError(err));
      } finally {
        syncInFlightRef.current = false;
        setLoadingProfile(false);
      }
    },
    [notify]
  );

  // Listen to Firebase Auth state (or resume guest session)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        await syncCloudProfile(user, profileRef.current?.uid === 'guest_local');
      } else if (isGuestModeActive()) {
        if (profileRef.current?.uid !== 'guest_local') {
          loadLocalGuestSession();
        }
      } else {
        profileRef.current = null;
        dailyLogRef.current = null;
        foodEntriesRef.current = [];
        setGuestMode(false);
        setProfile(null);
        setDailyLog(null);
        setFoodEntries([]);
        setRecentLogs([]);
        setWeightEntries([]);
      }
    });
    return () => unsub();
  }, [loadLocalGuestSession, syncCloudProfile]);

  // Helper wrappers for cloud vs local persistence
  const persistProfileFields = useCallback(
    async (
      uid: string,
      updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'createdAt' | 'updatedAt'>>
    ) => {
      if (guestMode || !firebaseUser || uid === 'guest_local') {
        updateLocalProfileFields(updates);
      } else {
        await updateUserProfileFields(firebaseUser.uid, updates);
      }
    },
    [guestMode, firebaseUser]
  );

  const persistDailyLog = useCallback(
    async (uid: string, log: DailyLog) => {
      if (guestMode || !firebaseUser || uid === 'guest_local') {
        saveLocalDailyLog(log);
      } else {
        await saveDailyLog(firebaseUser.uid, { ...log, ownerId: firebaseUser.uid });
      }
    },
    [guestMode, firebaseUser]
  );

  // Load selected date when changed (guards against out-of-order cloud responses)
  const handleChangeDate = useCallback(
    async (iso: string) => {
      const seq = ++dateLoadSeqRef.current;
      setSelectedDate(iso);
      if (guestMode && !firebaseUser) {
        const nextLog = getOrCreateLocalDailyLog(iso);
        const nextEntries = getLocalFoodEntriesForDate(iso);
        dailyLogRef.current = nextLog;
        foodEntriesRef.current = nextEntries;
        setDailyLog(nextLog);
        setFoodEntries(nextEntries);
        return;
      }
      if (!firebaseUser) return;
      try {
        const [log, entries] = await Promise.all([
          getOrCreateDailyLog(firebaseUser.uid, iso),
          getFoodEntriesForDate(firebaseUser.uid, iso),
        ]);
        if (dateLoadSeqRef.current !== seq) return;
        dailyLogRef.current = log;
        foodEntriesRef.current = entries;
        setDailyLog(log);
        setFoodEntries(entries);
      } catch (err) {
        if (dateLoadSeqRef.current !== seq) return;
        console.warn('Date switch fallback:', err);
        notify('Could not load that day from the cloud. Showing cached data.');
      }
    },
    [firebaseUser, guestMode, notify]
  );

  // Continue as guest (no login)
  const handleContinueAsGuest = () => {
    setAuthError(null);
    setGuestBannerDismissed(false);
    loadLocalGuestSession();
    notify('Using local mode. Tap Log In anytime to sync your data.');
  };

  // Exit guest or sign out
  const handleExitSession = async () => {
    dateLoadSeqRef.current += 1;
    if (firebaseUser) {
      await signOutUser().catch(() => {});
    }
    profileRef.current = null;
    dailyLogRef.current = null;
    foodEntriesRef.current = [];
    setGuestMode(false);
    setGuestModeActive(false);
    setGuestBannerDismissed(false);
    setAuthError(null);
    setPendingMerge(false);
    setLoggerState(null);
    setProfile(null);
    setDailyLog(null);
    setFoodEntries([]);
    setRecentLogs([]);
    setWeightEntries([]);
    setSelectedDate(todayIso());
    setActiveTab('dashboard');
    setShowQuiz(false);
  };

  // Google Sign-In (works from Welcome Screen, Guest Mode, Quiz Modal, Retry Sync, or Switch Account)
  const handleSignIn = async () => {
    setAuthError(null);
    if (firebaseUser && (!profileRef.current || profileRef.current.uid === 'guest_local')) {
      await syncCloudProfile(firebaseUser, true);
      return;
    }
    setSigningIn(true);
    try {
      const user = await signInWithGoogle();
      setFirebaseUser(user);
      if (!syncInFlightRef.current && profileRef.current?.uid !== user.uid) {
        await syncCloudProfile(user, true);
      }
    } catch (err: any) {
      const msg = describeFirebaseAuthError(err);
      setAuthError(msg);
      if (guestMode) {
        notify(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  // Recover to pure local mode if Firebase sign-in succeeded but cloud sync was dismissed
  const handleStayInLocalMode = async () => {
    if (firebaseUser) {
      await signOutUser().catch(() => {});
    }
    setAuthError(null);
    loadLocalGuestSession();
  };

  // Merge local guest data into an existing signed-in cloud account
  const handleMergeGuestIntoCloud = async () => {
    if (!firebaseUser || !profile) return;
    setMergingGuest(true);
    try {
      const guestSnap = getLocalGuestSnapshot();
      const uid = firebaseUser.uid;
      const foodResults = await Promise.allSettled(
        guestSnap.foodEntries.map((fe) => {
          const { id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = fe;
          return addFoodEntry(uid, rest);
        })
      );
      const addedFoods = foodResults.filter((r) => r.status === 'fulfilled');
      await Promise.allSettled(
        guestSnap.weights.map((we) =>
          addWeightEntry(uid, we.weightKg, we.note || '', we.date)
        )
      );
      // Merge daily logs (keep higher water/steps and recompute food totals for each date)
      for (const localLog of Object.values(guestSnap.logs || {})) {
        const cloudLog = await getOrCreateDailyLog(uid, localLog.date);
        const dateFoods = await getFoodEntriesForDate(uid, localLog.date);
        const dateTotals = sumFoodEntries(dateFoods);
        await saveDailyLog(uid, {
          ...cloudLog,
          waterMl: Math.max(cloudLog.waterMl, localLog.waterMl),
          waterEvents: [...cloudLog.waterEvents, ...localLog.waterEvents].slice(-30),
          steps: Math.max(cloudLog.steps, localLog.steps),
          caloriesBurnedSteps: Math.max(cloudLog.caloriesBurnedSteps, localLog.caloriesBurnedSteps),
          caloriesIn: dateTotals.calories,
          proteinG: dateTotals.proteinG,
          carbsG: dateTotals.carbsG,
          fatG: dateTotals.fatG,
          fiberG: dateTotals.fiberG,
        });
      }
      if (guestSnap.profile?.quizCompleted && !profile.quizCompleted) {
        const nextFields = {
          quizCompleted: true,
          biometrics: guestSnap.profile.biometrics,
          targets: guestSnap.profile.targets,
          unitSystem: guestSnap.profile.unitSystem,
        };
        await updateUserProfileFields(uid, nextFields);
        setProfile({ ...profile, ...nextFields });
      }
      const [log, entries, logs7, weights] = await Promise.all([
        getOrCreateDailyLog(uid, selectedDate),
        getFoodEntriesForDate(uid, selectedDate),
        getRecentDailyLogs(uid, 7),
        getWeightEntries(uid, 30),
      ]);
      setDailyLog(log);
      setFoodEntries(entries);
      setRecentLogs(logs7.length > 0 ? logs7 : [log]);
      setWeightEntries(weights);
      clearLocalGuestData();
      setPendingMerge(false);
      notify(
        `Merged ${addedFoods.length} meal${addedFoods.length === 1 ? '' : 's'} and local progress into your cloud account!`
      );
    } catch (err) {
      console.error(err);
      notify('Could not merge local data right now. Please try again.');
    } finally {
      setMergingGuest(false);
    }
  };

  const handleDiscardGuestAfterSignIn = () => {
    clearLocalGuestData();
    setPendingMerge(false);
    notify('Switched to your existing cloud account.');
  };

  const flushCloudStepsNow = useCallback(async () => {
    if (stepFlushTimerRef.current !== null) {
      window.clearTimeout(stepFlushTimerRef.current);
      stepFlushTimerRef.current = null;
    }
    const p = profileRef.current;
    const log = dailyLogRef.current;
    if (!p || !log || unsyncedStepDeltaRef.current <= 0) return;
    unsyncedStepDeltaRef.current = 0;
    try {
      await Promise.all([
        persistDailyLog(p.uid, log),
        persistProfileFields(p.uid, {
          xp: p.xp,
          level: p.level,
          characterXp: p.characterXp,
          coins: p.coins,
          totalCoinsEarned: p.totalCoinsEarned,
          streakDays: p.streakDays,
          bestStreak: p.bestStreak,
          lastLogDate: p.lastLogDate,
          unlockedAchievementIds: p.unlockedAchievementIds,
          stats: p.stats,
          ownedAccessoryIds: p.ownedAccessoryIds,
          equipped: p.equipped,
        }),
      ]);
    } catch (err) {
      console.warn('Deferred step cloud sync failed:', err);
    }
  }, [persistDailyLog, persistProfileFields]);

  useEffect(() => {
    const flushOnHide = () => {
      if (document.visibilityState === 'hidden') {
        void flushCloudStepsNow();
      }
    };
    const flushOnPageHide = () => {
      void flushCloudStepsNow();
    };
    document.addEventListener('visibilitychange', flushOnHide);
    window.addEventListener('pagehide', flushOnPageHide);
    return () => {
      document.removeEventListener('visibilitychange', flushOnHide);
      window.removeEventListener('pagehide', flushOnPageHide);
      if (stepFlushTimerRef.current !== null) {
        window.clearTimeout(stepFlushTimerRef.current);
      }
    };
  }, [flushCloudStepsNow]);

  // Evaluate XP, Coins, Daily Goal Quests, Levels, and Achievements atomically
  const applyRewardsAndPersist = useCallback(
    async (
      nextProfile: UserProfile,
      nextLog: DailyLog,
      extraXp = 0,
      extraCoins = 0,
      toastHints: string[] = [],
      deferCloudSync = false
    ) => {
      const char = getCharacterById(nextProfile.characterId);
      let gainXp = Math.round(extraXp * (char.perkBonus.xpOnLog || 1));
      let gainCoins = extraCoins;
      const notices = [...toastHints];

      // Check Daily Goal Rewards (claim once per day)
      const claimed = { ...nextLog.goalRewardsClaimed };
      const stats = { ...nextProfile.stats };

      // 1. Calorie Goal (logged at least 1 meal and within ±10% of target)
      if (
        !claimed.calories &&
        nextLog.caloriesIn >= nextProfile.targets.calories * 0.85 &&
        nextLog.caloriesIn <= nextProfile.targets.calories * 1.1
      ) {
        claimed.calories = true;
        stats.daysHitCalorieGoal += 1;
        const c = Math.round(40 * (char.perkBonus.coinsOnGoal || 1));
        gainCoins += c;
        gainXp += 80;
        notices.push(`Calorie Goal hit (+${c} coins)`);
      }

      // 2. Protein Goal
      if (!claimed.protein && nextLog.proteinG >= nextProfile.targets.proteinG) {
        claimed.protein = true;
        stats.daysHitProteinGoal += 1;
        const c = Math.round(35 * (char.perkBonus.proteinBonus || 1));
        gainCoins += c;
        gainXp += 70;
        notices.push(`Protein Goal hit (+${c} coins)`);
      }

      // 3. Water Goal
      if (!claimed.water && nextLog.waterMl >= nextProfile.targets.waterMl) {
        claimed.water = true;
        stats.daysHitWaterGoal += 1;
        const c = Math.round(30 * (char.perkBonus.waterBonus || 1));
        gainCoins += c;
        gainXp += 60;
        notices.push(`Water Goal hit (+${c} coins)`);
      }

      // 4. Step Goal
      if (!claimed.steps && nextLog.steps >= nextProfile.targets.steps) {
        claimed.steps = true;
        stats.daysHitStepGoal += 1;
        const c = Math.round(45 * (char.perkBonus.stepBonus || 1));
        gainCoins += c;
        gainXp += 90;
        notices.push(`Step Goal hit (+${c} coins)`);
      }

      const updatedLog: DailyLog = { ...nextLog, goalRewardsClaimed: claimed };
      const charId = nextProfile.characterId;
      const baseCharacterXp: Record<string, number> = {
        ...(nextProfile.characterXp || {}),
      };
      if (typeof baseCharacterXp[charId] !== 'number') {
        baseCharacterXp[charId] = getCharacterXp(nextProfile, charId);
      }

      const oldCharLevel = levelFromXp(baseCharacterXp[charId]);
      const totalXp = nextProfile.xp + gainXp;
      let nextCharXp = baseCharacterXp[charId] + gainXp;
      let charLevel = levelFromXp(nextCharXp);
      let totalCoins = nextProfile.coins + gainCoins;
      let totalCoinsEarned = nextProfile.totalCoinsEarned + gainCoins;

      // Per-character level-up bonus & 5-level visual evolution callout
      if (charLevel > oldCharLevel) {
        const lvlBonus = (charLevel - oldCharLevel) * 50;
        totalCoins += lvlBonus;
        totalCoinsEarned += lvlBonus;
        const crossedTier =
          Math.floor(charLevel / 5) > Math.floor(oldCharLevel / 5) ||
          (charLevel === MAX_CHARACTER_LEVEL && oldCharLevel < MAX_CHARACTER_LEVEL);
        if (crossedTier) {
          notices.push(
            `${char.name} evolved to Level ${charLevel} — ${getEvolutionTier(charLevel).tierLabel} form unlocked! (+${lvlBonus} coins)`
          );
        } else {
          notices.push(`${char.name} reached Level ${charLevel}/${MAX_CHARACTER_LEVEL} (+${lvlBonus} coins)`);
        }
      }

      let tempProfile: UserProfile = {
        ...nextProfile,
        xp: totalXp,
        level: charLevel,
        characterXp: { ...baseCharacterXp, [charId]: nextCharXp },
        coins: totalCoins,
        totalCoinsEarned,
        stats,
      };

      // Check Achievements (also feeds active character's XP!)
      const unlockedIds = new Set(tempProfile.unlockedAchievementIds);
      for (const ach of ACHIEVEMENTS) {
        if (!unlockedIds.has(ach.id)) {
          const res = ach.check(tempProfile, updatedLog);
          if (res.unlocked) {
            unlockedIds.add(ach.id);
            tempProfile.coins += ach.coinReward;
            tempProfile.totalCoinsEarned += ach.coinReward;
            tempProfile.xp += ach.xpReward;
            const cur = tempProfile.characterXp?.[charId] ?? 0;
            const prevLvl = levelFromXp(cur);
            nextCharXp = cur + ach.xpReward;
            const newLvl = levelFromXp(nextCharXp);
            tempProfile.characterXp = { ...(tempProfile.characterXp || {}), [charId]: nextCharXp };
            tempProfile.level = newLvl;
            notices.push(`Achievement: ${ach.title} (+${ach.coinReward} coins)`);
            if (newLvl > prevLvl) {
              const achLvlBonus = (newLvl - prevLvl) * 50;
              tempProfile.coins += achLvlBonus;
              tempProfile.totalCoinsEarned += achLvlBonus;
              const crossed =
                Math.floor(newLvl / 5) > Math.floor(prevLvl / 5) ||
                (newLvl === MAX_CHARACTER_LEVEL && prevLvl < MAX_CHARACTER_LEVEL);
              notices.push(
                crossed
                  ? `${char.name} evolved to ${getEvolutionTier(newLvl).tierLabel} form at Lvl ${newLvl}!`
                  : `${char.name} reached Level ${newLvl}/${MAX_CHARACTER_LEVEL}`
              );
            }
          }
        }
      }
      tempProfile.unlockedAchievementIds = Array.from(unlockedIds);

      profileRef.current = tempProfile;
      dailyLogRef.current = updatedLog;
      setProfile(tempProfile);
      setDailyLog(updatedLog);
      setRecentLogs((prev) => {
        const exists = prev.some((l) => l.date === updatedLog.date);
        if (!exists) return [...prev.slice(-6), updatedLog];
        return prev.map((l) => (l.date === updatedLog.date ? updatedLog : l));
      });

      if (deferCloudSync && notices.length === 0 && tempProfile.uid !== 'guest_local') {
        // Keep local cache fresh instantly while batching Firestore writes during active walks
        saveLocalDailyLog(updatedLog);
        updateLocalProfileFields({
          xp: tempProfile.xp,
          level: tempProfile.level,
          characterXp: tempProfile.characterXp,
          coins: tempProfile.coins,
          totalCoinsEarned: tempProfile.totalCoinsEarned,
          streakDays: tempProfile.streakDays,
          bestStreak: tempProfile.bestStreak,
          lastLogDate: tempProfile.lastLogDate,
          unlockedAchievementIds: tempProfile.unlockedAchievementIds,
          stats: tempProfile.stats,
        });
        if (unsyncedStepDeltaRef.current >= 25) {
          void flushCloudStepsNow();
        } else {
          if (stepFlushTimerRef.current !== null) {
            window.clearTimeout(stepFlushTimerRef.current);
          }
          stepFlushTimerRef.current = window.setTimeout(() => {
            void flushCloudStepsNow();
          }, 8000);
        }
        return;
      }

      unsyncedStepDeltaRef.current = 0;
      if (stepFlushTimerRef.current !== null) {
        window.clearTimeout(stepFlushTimerRef.current);
        stepFlushTimerRef.current = null;
      }

      try {
        await Promise.all([
          persistDailyLog(tempProfile.uid, updatedLog),
          persistProfileFields(tempProfile.uid, {
            xp: tempProfile.xp,
            level: tempProfile.level,
            characterXp: tempProfile.characterXp,
            coins: tempProfile.coins,
            totalCoinsEarned: tempProfile.totalCoinsEarned,
            streakDays: tempProfile.streakDays,
            bestStreak: tempProfile.bestStreak,
            lastLogDate: tempProfile.lastLogDate,
            unlockedAchievementIds: tempProfile.unlockedAchievementIds,
            stats: tempProfile.stats,
            ownedAccessoryIds: tempProfile.ownedAccessoryIds,
            equipped: tempProfile.equipped,
          }),
        ]);
      } catch (err) {
        console.warn('Cloud save failed:', err);
        notify('Saved on screen, but cloud sync had a hiccup. Try again shortly.');
        return;
      }

      if (notices.length > 0) {
        notify(notices.join(' · '));
      }
    },
    [notify, persistDailyLog, persistProfileFields, flushCloudStepsNow]
  );

  // Quiz Complete
  const handleCompleteQuiz = async (res: {
    biometrics: UserBiometrics;
    targets: UserTargets;
    unitSystem: UnitSystem;
    characterId: string;
  }) => {
    if (!profile) return;
    const isFirst = !profile.quizCompleted;
    const bonusCoins = isFirst ? 50 : 0;
    const nextCharXp: Record<string, number> = { ...(profile.characterXp || {}) };
    if (typeof nextCharXp[profile.characterId] !== 'number') {
      nextCharXp[profile.characterId] = getCharacterXp(profile, profile.characterId);
    }
    if (typeof nextCharXp[res.characterId] !== 'number') {
      nextCharXp[res.characterId] = 0;
    }
    const nextCharLevel = levelFromXp(nextCharXp[res.characterId]);
    const updated: UserProfile = {
      ...profile,
      biometrics: res.biometrics,
      targets: res.targets,
      unitSystem: res.unitSystem,
      characterId: res.characterId,
      characterXp: nextCharXp,
      level: nextCharLevel,
      quizCompleted: true,
      coins: profile.coins + bonusCoins,
      totalCoinsEarned: profile.totalCoinsEarned + bonusCoins,
    };
    setProfile(updated);
    setShowQuiz(false);
    try {
      await persistProfileFields(profile.uid, {
        biometrics: res.biometrics,
        targets: res.targets,
        unitSystem: res.unitSystem,
        characterId: res.characterId,
        characterXp: nextCharXp,
        level: nextCharLevel,
        quizCompleted: true,
        coins: updated.coins,
        totalCoinsEarned: updated.totalCoinsEarned,
      });
      if (isFirst) {
        if (guestMode || !firebaseUser || profile.uid === 'guest_local') {
          addLocalWeightEntry(res.biometrics.weightKg, 'Starting weight');
          setWeightEntries(getLocalWeightEntries(30));
        } else {
          await addWeightEntry(firebaseUser.uid, res.biometrics.weightKg, 'Starting weight');
          const weights = await getWeightEntries(firebaseUser.uid, 30);
          setWeightEntries(weights);
        }
        notify(`Plan saved with ${getCharacterById(res.characterId).name} (+50 welcome coins)`);
      } else {
        notify('Your personalized targets and companion match have been updated.');
      }
    } catch (err) {
      console.warn('Quiz save warning:', err);
      notify('Plan applied locally. Cloud sync will retry on your next action.');
    }
  };

  // Log Food Entries (reads latest refs so rapid logs never overwrite each other)
  const handleLogFoods = async (
    entriesToSave: Array<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    const created: FoodEntry[] = [];
    let firstError: unknown = null;
    for (const item of entriesToSave) {
      try {
        const saved =
          guestMode || !firebaseUser || activeProfile.uid === 'guest_local'
            ? addLocalFoodEntry(item)
            : await addFoodEntry(firebaseUser.uid, item);
        created.push(saved);
      } catch (err) {
        firstError = err;
        break;
      }
    }

    if (created.length === 0) {
      throw firstError ?? new Error('Could not save food entry right now.');
    }

    const latestProfile = profileRef.current ?? activeProfile;
    const latestLog = dailyLogRef.current ?? activeLog;
    const matchingDateCreated = created.filter((e) => e.date === latestLog.date);
    const updatedEntries = [...foodEntriesRef.current, ...matchingDateCreated];
    foodEntriesRef.current = updatedEntries;
    setFoodEntries(updatedEntries);
    const totals = sumFoodEntries(updatedEntries);

    const barcodeAdds = created.filter((e) => e.source === 'barcode').length;
    const aiAdds = created.filter((e) => e.source === 'ai_text' || e.source === 'ai_photo').length;

    // Streak update
    let streakDays = latestProfile.streakDays;
    let bestStreak = latestProfile.bestStreak;
    let lastLogDate = latestProfile.lastLogDate;
    const today = todayIso();
    if (latestLog.date === today && lastLogDate !== today) {
      streakDays = lastLogDate === shiftDateIso(today, -1) ? streakDays + 1 : 1;
      bestStreak = Math.max(bestStreak, streakDays);
      lastLogDate = today;
    }

    const nextProfile: UserProfile = {
      ...latestProfile,
      streakDays,
      bestStreak,
      lastLogDate,
      stats: {
        ...latestProfile.stats,
        totalMealsLogged: latestProfile.stats.totalMealsLogged + created.length,
        totalBarcodeScans: latestProfile.stats.totalBarcodeScans + barcodeAdds,
        totalAiAnalyses: latestProfile.stats.totalAiAnalyses + aiAdds,
      },
    };

    const nextLog: DailyLog = {
      ...latestLog,
      caloriesIn: totals.calories,
      proteinG: totals.proteinG,
      carbsG: totals.carbsG,
      fatG: totals.fatG,
      fiberG: totals.fiberG,
    };

    const xpEarned = created.length * 25 + aiAdds * 10 + barcodeAdds * 10;
    const coinEarned = created.length * 10;
    const hints = [
      `Logged ${created.length} item${created.length > 1 ? 's' : ''} (+${xpEarned} XP, +${coinEarned} coins)`,
    ];
    if (firstError) {
      hints.push('Some items could not be saved.');
    }
    await applyRewardsAndPersist(nextProfile, nextLog, xpEarned, coinEarned, hints);
  };

  // Update Food Entry (serving size, meal slot, macros, micros)
  const handleUpdateFood = async (
    entryId: string,
    updates: Partial<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    try {
      if (guestMode || !firebaseUser || activeProfile.uid === 'guest_local') {
        updateLocalFoodEntry(entryId, updates);
      } else {
        await updateFoodEntry(firebaseUser.uid, entryId, updates);
      }
      const updatedEntries = foodEntriesRef.current.map((f) =>
        f.id === entryId ? { ...f, ...updates } : f
      );
      foodEntriesRef.current = updatedEntries;
      setFoodEntries(updatedEntries);
      const totals = sumFoodEntries(updatedEntries);
      const latestLog = dailyLogRef.current ?? activeLog;
      const latestProfile = profileRef.current ?? activeProfile;
      const nextLog: DailyLog = {
        ...latestLog,
        caloriesIn: totals.calories,
        proteinG: totals.proteinG,
        carbsG: totals.carbsG,
        fatG: totals.fatG,
        fiberG: totals.fiberG,
      };
      await applyRewardsAndPersist(latestProfile, nextLog, 0, 0, ['Food entry updated.']);
    } catch (err) {
      console.warn('Update food error:', err);
      notify('Could not update that food entry right now. Please try again.');
      throw err;
    }
  };

  // Delete Food Entry
  const handleDeleteFood = async (entryId: string) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    try {
      if (guestMode || !firebaseUser || activeProfile.uid === 'guest_local') {
        deleteLocalFoodEntry(entryId);
      } else {
        await deleteFoodEntry(firebaseUser.uid, entryId);
      }
      const updatedEntries = foodEntriesRef.current.filter((f) => f.id !== entryId);
      foodEntriesRef.current = updatedEntries;
      setFoodEntries(updatedEntries);
      const totals = sumFoodEntries(updatedEntries);
      const latestLog = dailyLogRef.current ?? activeLog;
      const nextLog: DailyLog = {
        ...latestLog,
        caloriesIn: totals.calories,
        proteinG: totals.proteinG,
        carbsG: totals.carbsG,
        fatG: totals.fatG,
        fiberG: totals.fiberG,
      };
      dailyLogRef.current = nextLog;
      setDailyLog(nextLog);
      await persistDailyLog(activeProfile.uid, nextLog);
    } catch (err) {
      console.warn('Delete food error:', err);
      notify('Could not delete that food entry right now. Please try again.');
    }
  };

  // Water Log (uses refs so rapid preset taps accumulate accurately instead of overwriting)
  const handleAddWater = async (ml: number, label: string) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const event = { id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ml, label, time };
    const nextLog: DailyLog = {
      ...activeLog,
      waterMl: activeLog.waterMl + ml,
      waterEvents: [...activeLog.waterEvents, event].slice(-30),
    };
    const nextProfile: UserProfile = {
      ...activeProfile,
      stats: { ...activeProfile.stats, totalWaterMl: activeProfile.stats.totalWaterMl + ml },
    };
    await applyRewardsAndPersist(nextProfile, nextLog, 8, 2);
  };

  const handleRemoveWaterEvent = async (eventId: string) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    const target = activeLog.waterEvents.find((e) => e.id === eventId);
    if (!target) return;
    const nextLog: DailyLog = {
      ...activeLog,
      waterMl: Math.max(0, activeLog.waterMl - target.ml),
      waterEvents: activeLog.waterEvents.filter((e) => e.id !== eventId),
    };
    dailyLogRef.current = nextLog;
    setDailyLog(nextLog);
    try {
      await persistDailyLog(activeProfile.uid, nextLog);
    } catch (err) {
      console.warn('Remove water error:', err);
      notify('Could not sync water update right now.');
    }
  };

  // Step Log
  const handleSetSteps = async (steps: number, deferCloudSync = false) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    const safeSteps = Math.max(0, Math.min(200000, Math.round(steps)));
    const delta = Math.max(0, safeSteps - activeLog.steps);
    if (deferCloudSync && delta > 0) {
      unsyncedStepDeltaRef.current += delta;
    }
    const nextLog: DailyLog = {
      ...activeLog,
      steps: safeSteps,
      caloriesBurnedSteps: estimateStepCalories(safeSteps, activeProfile.biometrics.weightKg),
    };
    const nextProfile: UserProfile = {
      ...activeProfile,
      stats: { ...activeProfile.stats, totalSteps: activeProfile.stats.totalSteps + delta },
    };
    await applyRewardsAndPersist(
      nextProfile,
      nextLog,
      delta > 0 ? Math.min(40, Math.round(delta / 50)) : 0,
      0,
      [],
      deferCloudSync
    );
  };

  // Unit System Change
  const handleChangeUnitSystem = async (unit: UnitSystem) => {
    const activeProfile = profileRef.current;
    if (!activeProfile || activeProfile.unitSystem === unit) return;
    const nextProfile = { ...activeProfile, unitSystem: unit };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    try {
      await persistProfileFields(activeProfile.uid, { unitSystem: unit });
      notify(`Switched to ${unit === 'imperial' ? 'Imperial (oz, lbs, mi)' : 'Metric (ml, kg, km)'}.`);
    } catch (err) {
      console.warn('Unit update error:', err);
      notify('Unit preference updated locally.');
    }
  };

  // Shop Purchases
  const handleBuyItems = async (items: AccessoryItem[], equipAfter: boolean) => {
    const activeProfile = profileRef.current;
    const activeLog = dailyLogRef.current;
    if (!activeProfile || !activeLog) return;
    const toBuy = items.filter(
      (it) => !activeProfile.ownedAccessoryIds.includes(it.id) && isAccessoryAvailableForPurchase(it)
    );
    if (toBuy.length === 0) {
      throw new Error("These items are not available in today's shop.");
    }
    const cost = toBuy.reduce((s, it) => s + it.price, 0);
    if (activeProfile.coins < cost) throw new Error('Not enough coins.');

    const nextOwned = [...activeProfile.ownedAccessoryIds, ...toBuy.map((i) => i.id)];
    const nextEquipped = { ...activeProfile.equipped };
    if (equipAfter) {
      toBuy.forEach((it) => {
        nextEquipped[it.slot] = it.id;
      });
    }
    const nextProfile: UserProfile = {
      ...activeProfile,
      coins: activeProfile.coins - cost,
      ownedAccessoryIds: nextOwned,
      equipped: nextEquipped,
    };
    await applyRewardsAndPersist(nextProfile, activeLog, toBuy.length * 20, 0);
  };

  const handleEquipSlot = async (slot: AccessorySlot, itemId: string) => {
    const activeProfile = profileRef.current;
    if (!activeProfile) return;
    const nextEquipped = { ...activeProfile.equipped, [slot]: itemId };
    const nextProfile = { ...activeProfile, equipped: nextEquipped };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    try {
      await persistProfileFields(activeProfile.uid, { equipped: nextEquipped });
    } catch (err) {
      console.warn('Equip sync error:', err);
      notify('Could not sync equipped item right now.');
    }
  };

  const handleSwitchCharacter = async (characterId: string) => {
    const activeProfile = profileRef.current;
    if (!activeProfile) return;
    const nextCharXp: Record<string, number> = { ...(activeProfile.characterXp || {}) };
    if (typeof nextCharXp[activeProfile.characterId] !== 'number') {
      nextCharXp[activeProfile.characterId] = getCharacterXp(activeProfile, activeProfile.characterId);
    }
    if (typeof nextCharXp[characterId] !== 'number') {
      nextCharXp[characterId] = 0;
    }
    const nextLevel = levelFromXp(nextCharXp[characterId]);
    const nextProfile = { ...activeProfile, characterId, level: nextLevel, characterXp: nextCharXp };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    try {
      await persistProfileFields(activeProfile.uid, {
        characterId,
        level: nextLevel,
        characterXp: nextCharXp,
      });
      notify(
        `Switched to ${getCharacterById(characterId).name} (Lvl ${nextLevel}/${MAX_CHARACTER_LEVEL}).`
      );
    } catch (err) {
      console.warn('Character switch error:', err);
      notify('Companion switched locally; cloud sync will retry shortly.');
    }
  };

  const handleLogWeight = async (weightKg: number, note: string) => {
    const activeProfile = profileRef.current;
    if (!activeProfile) return;
    const entry =
      guestMode || !firebaseUser || activeProfile.uid === 'guest_local'
        ? addLocalWeightEntry(weightKg, note, todayIso())
        : await addWeightEntry(firebaseUser.uid, weightKg, note, todayIso());
    setWeightEntries((prev) =>
      [...prev, entry].sort((a, b) => a.date.localeCompare(b.date)).slice(-30)
    );
    const nextBio = { ...activeProfile.biometrics, weightKg };
    const nextProfile = { ...activeProfile, biometrics: nextBio };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    try {
      localStorage.removeItem(`vv_weight_snooze_${activeProfile.uid}`);
    } catch {
      // ignore storage quota errors
    }
    await persistProfileFields(activeProfile.uid, { biometrics: nextBio });
  };

  // Update Weekly Weight Pace & Macro Percentage Targets
  const handleUpdateGoals = async (nextBio: UserBiometrics, nextTargets: UserTargets) => {
    if (!profile) return;
    setProfile({ ...profile, biometrics: nextBio, targets: nextTargets });
    await persistProfileFields(profile.uid, {
      biometrics: nextBio,
      targets: nextTargets,
    });
    notify(
      `Updated goals: ${nextTargets.calories.toLocaleString()} kcal · P${nextTargets.proteinG}g / C${nextTargets.carbsG}g / F${nextTargets.fatG}g`
    );
  };

  // Global automatic step tracking (auto-starts & stays on while VitaVenture is open)
  const latestStepsRef = useRef(0);
  useEffect(() => {
    latestStepsRef.current = dailyLog?.steps ?? 0;
  }, [dailyLog?.steps]);

  const handleAddStepsDelta = useCallback(
    (delta: number) => {
      if (delta <= 0) return;
      const nextTotal = latestStepsRef.current + delta;
      latestStepsRef.current = nextTotal;
      void handleSetSteps(nextTotal, true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, dailyLog]
  );

  // Automatic midnight rollover so an Always-On session switches cleanly to the new calendar day
  useEffect(() => {
    const checkMidnightRollover = () => {
      const currentToday = todayIso();
      if (currentToday !== knownTodayRef.current) {
        const prevToday = knownTodayRef.current;
        knownTodayRef.current = currentToday;
        if (selectedDate === prevToday && profileRef.current) {
          void handleChangeDate(currentToday);
        }
      }
    };
    const timer = window.setInterval(checkMidnightRollover, 30000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkMidnightRollover();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  // Capture Apple Health / Shortcut sync query param (?syncSteps=8420&source=apple_health)
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const rawSteps = url.searchParams.get('syncSteps');
      if (rawSteps !== null) {
        const parsed = Math.round(Number(rawSteps));
        const source = url.searchParams.get('source') || 'apple_health';
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 200000) {
          pendingHealthSyncRef.current = { steps: parsed, source };
          sessionStorage.setItem(
            'vitaventure_pending_health_sync',
            JSON.stringify({ steps: parsed, source })
          );
        }
        url.searchParams.delete('syncSteps');
        url.searchParams.delete('source');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      } else if (!pendingHealthSyncRef.current) {
        const saved = sessionStorage.getItem('vitaventure_pending_health_sync');
        if (saved) {
          const obj = JSON.parse(saved);
          if (obj && Number.isFinite(obj.steps) && obj.steps >= 0 && obj.steps <= 200000) {
            pendingHealthSyncRef.current = { steps: obj.steps, source: obj.source || 'apple_health' };
          }
        }
      }
    } catch {
      // ignore URL/sessionStorage parsing errors
    }
  }, []);

  // Apply queued Apple Health sync as soon as profile & today's log finish loading
  useEffect(() => {
    const pending = pendingHealthSyncRef.current;
    if (!pending || !profile || !dailyLog) return;
    pendingHealthSyncRef.current = null;
    try {
      sessionStorage.removeItem('vitaventure_pending_health_sync');
    } catch {
      // ignore
    }
    const label = pending.source === 'apple_health' ? 'Apple Health' : 'Health App';
    if (pending.steps > dailyLog.steps) {
      const next = pending.steps;
      latestStepsRef.current = next;
      handleSetSteps(next);
      notify(`Synced ${next.toLocaleString()} steps from ${label}!`);
    } else {
      notify(`${label} is up to date (${dailyLog.steps.toLocaleString()} steps).`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, dailyLog]);

  const stepTracker = useAutoStepTracker({
    enabled: Boolean(profile && dailyLog),
    canFlushToToday: Boolean(profile && dailyLog && selectedDate === todayIso()),
    currentSteps: dailyLog?.steps ?? 0,
    onAddStepsDelta: handleAddStepsDelta,
  });

  const isLikelyMobileDevice =
    typeof navigator !== 'undefined' &&
    (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      navigator.maxTouchPoints > 1 ||
      (typeof DeviceMotionEvent !== 'undefined' &&
        typeof (DeviceMotionEvent as any).requestPermission === 'function'));

  const showStepGestureBanner =
    Boolean(profile && dailyLog) &&
    !showQuiz &&
    !pendingMerge &&
    isLikelyMobileDevice &&
    stepTracker.supported &&
    stepTracker.alwaysOn &&
    stepTracker.needsSessionGesture;

  const currentShowcase = SHOWCASE_PRESETS[showcaseIndex];
  const activeNavItems = useMemo(
    () => [
      { id: 'dashboard' as NavTab, label: 'Today', icon: Home },
      { id: 'activity' as NavTab, label: 'Water & Steps', icon: Activity },
      { id: 'shop' as NavTab, label: 'Item Shop', icon: ShoppingBag },
      { id: 'profile' as NavTab, label: 'Profile', icon: UserIcon },
    ],
    []
  );

  // Loading state
  if (!authReady || (firebaseUser && loadingProfile)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0E0C] text-[#F1F5F3]">
        <BrandLogo size={56} />
        <p className="mt-4 text-sm text-[#9BB0A5]">Loading VitaVenture...</p>
      </div>
    );
  }

  // Unauthenticated Welcome Screen (if neither signed in nor guest)
  if ((!firebaseUser && !guestMode) || !profile || !dailyLog) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-[#090D12] text-[#F1F5F9]">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-2.5 sm:px-6 sm:py-5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <BrandLogo size={32} />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F1F5F3] whitespace-nowrap">
              VitaVenture
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleContinueAsGuest}
              className="hidden sm:inline-flex rounded-lg border border-white/[0.12] bg-[#111714] px-3.5 py-2 text-xs font-medium text-[#F1F5F3] hover:bg-[#17201C] whitespace-nowrap"
            >
              Skip Sign In
            </button>
            <button
              type="button"
              disabled={signingIn || loadingProfile}
              onClick={handleSignIn}
              className="rounded-lg bg-[#2EE58B] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50 whitespace-nowrap"
            >
              {signingIn || loadingProfile ? (
                'Connecting...'
              ) : firebaseUser && !profile ? (
                'Retry Sync'
              ) : (
                <>
                  <span className="sm:hidden">Sign In</span>
                  <span className="hidden sm:inline">Sign In with Google</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-4 sm:gap-10 px-4 py-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-8 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-3 sm:space-y-5">
            <p className="text-[11px] sm:text-sm font-medium bg-gradient-to-r from-[#2EE58B] via-[#38BDF8] to-[#F5A623] bg-clip-text text-transparent">
              35 Pixel Characters · USDA Barcodes · AI Photo Analysis
            </p>
            <h1 className="text-2xl sm:text-5xl font-semibold leading-[1.1] tracking-tight text-[#F1F5F3]">
              Precision nutrition built like a game you want to play.
            </h1>
            <p className="max-w-xl text-xs sm:text-base leading-relaxed text-[#9BB0A5]">
              Choose any of 35 evolving companions, log meals with USDA barcodes or AI photo recognition, track water and steps, and collect seasonal outfits with earned coins.
            </p>

            {authError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                <span className="min-w-0 flex-1">{authError}</span>
                {firebaseUser && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => syncCloudProfile(firebaseUser, true)}
                      className="rounded-md bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30"
                    >
                      Retry Sync
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        handleExitSession();
                      }}
                      className="rounded-md border border-rose-400/30 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/15"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={signingIn || loadingProfile}
                  onClick={handleSignIn}
                  className="rounded-xl bg-[#2EE58B] px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-semibold text-[#07110C] transition-colors hover:bg-[#25CC7A] disabled:opacity-50"
                >
                  {signingIn || loadingProfile
                    ? 'Connecting...'
                    : firebaseUser && !profile
                    ? 'Retry Cloud Sync'
                    : 'Continue with Google'}
                </button>
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  className="rounded-xl border border-white/[0.14] bg-[#111714] px-4 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-medium text-[#F1F5F3] transition-colors hover:bg-[#17201C]"
                >
                  Continue without logging in
                </button>
              </div>
              <p className="text-[11px] sm:text-xs text-[#6E8277]">
                Guest mode saves everything locally on this device. Sign in anytime to sync across devices.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-white/[0.08] pt-3.5 sm:pt-6 text-[11px] sm:text-xs">
              <div>
                <div className="font-mono text-base sm:text-lg font-semibold tabular-nums text-[#F1F5F3]">35</div>
                <div className="text-[#6E8277]">Evolving heroes</div>
              </div>
              <div>
                <div className="font-mono text-base sm:text-lg font-semibold tabular-nums text-[#F5A623]">{SEASONAL_HOLIDAY_COUNT} Holidays</div>
                <div className="text-[#6E8277]">Seasonal outfits</div>
              </div>
              <div>
                <div className="font-mono text-base sm:text-lg font-semibold tabular-nums text-[#2EE58B]">24 Micros</div>
                <div className="text-[#6E8277]">Global lab DBs</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="flex w-full max-w-xs sm:max-w-md flex-col items-center rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-8">
              <CharacterAvatar
                characterId={currentShowcase.characterId}
                level={10}
                equipped={currentShowcase.equipped}
                size={220}
                showBackdrop
                className="!h-[138px] !w-[138px] sm:!h-[240px] sm:!w-[240px]"
              />
              <div className="mt-3 sm:mt-5 text-center">
                <div className="text-xs sm:text-sm font-semibold text-[#F1F5F3]">
                  {currentShowcase.label}
                </div>
                <div className="mt-0.5 text-[11px] sm:text-xs text-[#6E8277]">
                  Preview & earn holiday items with coins from daily goals
                </div>
              </div>
              <div className="mt-4 flex items-center gap-1.5">
                {SHOWCASE_PRESETS.map((p, idx) => (
                  <button
                    key={p.label}
                    type="button"
                    aria-label={`Show ${p.label}`}
                    onClick={() => setShowcaseIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === showcaseIndex ? 'w-6 bg-[#2EE58B]' : 'w-1.5 bg-white/[0.2]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Authenticated or Local Guest Workspace
  const isLocalSession = !firebaseUser || profile.uid === 'guest_local';

  return (
    <div className="flex min-h-[100dvh] bg-[#090D12]/90 text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col justify-between border-r border-sky-200/[0.08] bg-[#0B111A] p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <BrandLogo size={36} />
            <span className="font-display text-lg font-bold tracking-tight text-[#F1F5F3] whitespace-nowrap">
              VitaVenture
            </span>
          </div>

          <nav className="space-y-1">
            {activeNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const tabColor =
                item.id === 'dashboard'
                  ? { activeCls: 'bg-[#2EE58B]/14 text-[#2EE58B] border border-[#2EE58B]/25', iconCls: 'text-[#2EE58B]' }
                  : item.id === 'activity'
                  ? { activeCls: 'bg-sky-500/14 text-sky-300 border border-sky-400/25', iconCls: 'text-sky-400' }
                  : item.id === 'shop'
                  ? { activeCls: 'bg-amber-500/14 text-amber-300 border border-amber-400/25', iconCls: 'text-amber-400' }
                  : { activeCls: 'bg-violet-500/14 text-violet-300 border border-violet-400/25', iconCls: 'text-violet-400' };
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                    active
                      ? tabColor.activeCls
                      : 'border border-transparent text-[#9BB0A5] hover:bg-white/[0.04] hover:text-[#F1F5F3]'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? tabColor.iconCls : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs text-[#6E8277]">Coins</span>
            <span className="flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-[#F5A623]">
              <Coins className="h-3.5 w-3.5" />
              {profile.coins.toLocaleString()}
            </span>
          </div>

          {isLocalSession && (
            <button
              type="button"
              disabled={signingIn || loadingProfile}
              onClick={handleSignIn}
              className="w-full rounded-lg border border-[#2EE58B]/40 bg-[#2EE58B]/10 px-3 py-2 text-xs font-medium text-[#2EE58B] hover:bg-[#2EE58B]/20 disabled:opacity-50"
            >
              {signingIn || loadingProfile
                ? 'Connecting...'
                : firebaseUser
                ? 'Retry Cloud Sync'
                : 'Log In with Google'}
            </button>
          )}

          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#111714] px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-[#F1F5F3]">
                {profile.displayName}
              </div>
              <div className="text-[11px] text-[#6E8277]">
                {!isLocalSession
                  ? `Lvl ${getCharacterLevel(profile)}/${MAX_CHARACTER_LEVEL} · Synced`
                  : `Lvl ${getCharacterLevel(profile)}/${MAX_CHARACTER_LEVEL} · Local`}
              </div>
            </div>
            <button
              type="button"
              onClick={handleExitSession}
              aria-label={firebaseUser ? 'Sign out' : 'Leave guest mode'}
              title={firebaseUser ? 'Sign out' : 'Return to welcome screen'}
              className="rounded-lg p-1.5 text-[#6E8277] hover:bg-white/[0.08] hover:text-[#F1F5F3]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (3-zone contract, clears iPhone status bar / Dynamic Island) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b border-sky-200/[0.08] bg-[#090E16] px-3 pt-[max(0.65rem,env(safe-area-inset-top))] pb-2.5 sm:gap-4 sm:px-4 sm:py-3 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <div className="lg:hidden shrink-0">
              <BrandLogo size={28} />
            </div>
            <span className="truncate text-sm font-medium text-[#9BB0A5]">
              {activeNavItems.find((i) => i.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {isLocalSession ? (
              <button
                type="button"
                disabled={signingIn || loadingProfile}
                onClick={handleSignIn}
                className="flex items-center gap-1 rounded-lg border border-[#2EE58B]/50 bg-[#2EE58B]/15 px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-[#2EE58B] hover:bg-[#2EE58B]/25 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                {signingIn || loadingProfile
                  ? 'Connecting…'
                  : firebaseUser
                  ? 'Retry Sync'
                  : 'Log In'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                title="View account & sign out options"
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111714] px-2.5 py-1.5 text-[11px] sm:text-xs font-medium text-[#9BB0A5] hover:text-[#F1F5F3] whitespace-nowrap shrink-0"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#2EE58B]" />
                Account
              </button>
            )}
            <div className="flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 font-mono text-xs font-semibold tabular-nums text-amber-300 sm:px-2.5 sm:gap-1.5">
              <Coins className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              {profile.coins.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={() => setLoggerState({ meal: 'lunch', tab: 'ai' })}
              className="flex items-center gap-1 sm:gap-1.5 rounded-lg bg-gradient-to-r from-[#2EE58B] to-[#14B8A6] px-2.5 py-1.5 text-xs font-semibold text-[#06130E] shadow-[0_2px_12px_rgba(46,229,139,0.28)] hover:brightness-110 transition-all whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Food
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-2.5 py-2.5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-4 sm:py-5 lg:px-8 lg:pb-10">
          {authError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              <span className="min-w-0 flex-1 leading-relaxed">{authError}</span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={signingIn || loadingProfile}
                  onClick={handleSignIn}
                  className="rounded-lg bg-rose-500/25 px-3 py-1.5 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/35 disabled:opacity-50 whitespace-nowrap"
                >
                  {signingIn || loadingProfile ? 'Connecting…' : firebaseUser ? 'Retry Sync' : 'Retry Log In'}
                </button>
                <button
                  type="button"
                  onClick={() => (firebaseUser ? handleStayInLocalMode() : setAuthError(null))}
                  className="rounded-lg border border-rose-400/30 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/15 whitespace-nowrap"
                >
                  {firebaseUser ? 'Stay Local' : 'Dismiss'}
                </button>
              </div>
            </div>
          )}

          {isLocalSession && !authError && !guestBannerDismissed && activeTab !== 'profile' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#2EE58B]/30 bg-[#101D17] px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold text-[#F1F5F3]">Local Mode</span>
                <span className="ml-1.5 text-xs text-[#9BB0A5]">
                  Data is stored only on this device. Log in anytime to sync &amp; back up.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={signingIn || loadingProfile}
                  onClick={handleSignIn}
                  className="flex items-center gap-1.5 rounded-lg bg-[#2EE58B] px-3 py-1.5 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50 whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  {signingIn || loadingProfile ? 'Connecting…' : 'Log In with Google'}
                </button>
                <button
                  type="button"
                  onClick={handleExitSession}
                  className="rounded-lg border border-white/[0.12] bg-[#16221C] px-2.5 py-1.5 text-[11px] font-medium text-[#9BB0A5] hover:text-[#F1F5F3] whitespace-nowrap"
                >
                  Login Screen
                </button>
                <button
                  type="button"
                  onClick={() => setGuestBannerDismissed(true)}
                  aria-label="Hide local mode notice"
                  className="rounded-lg p-1 text-[#6E8277] hover:bg-white/[0.06] hover:text-[#F1F5F3]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {showStepGestureBanner && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Footprints className="h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0 text-xs text-[#F1F5F3]">
                  <span className="font-semibold">Always-On Step Tracker:</span>{' '}
                  <span className="text-[#9BB0A5]">
                    Tap anywhere or press Connect to link your phone&apos;s motion sensor.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await stepTracker.requestAndEnable();
                  if (ok) notify('Always-On step tracking is live!');
                }}
                className="shrink-0 rounded-lg bg-[#2EE58B] px-3 py-1.5 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] whitespace-nowrap"
              >
                Connect Sensor
              </button>
            </div>
          )}

          <Suspense
            fallback={
              <div className="flex min-h-[40vh] items-center justify-center text-xs text-[#9BB0A5]">
                Loading view...
              </div>
            }
          >
            {activeTab === 'dashboard' && (
              <DashboardPage
                profile={profile}
                selectedDate={selectedDate}
                onChangeDate={handleChangeDate}
                dailyLog={dailyLog}
                foodEntries={foodEntries}
                onOpenLogger={(m, tab = 'ai') => setLoggerState({ meal: m, tab })}
                onUpdateFood={handleUpdateFood}
                onDeleteFood={handleDeleteFood}
                onQuickWater={handleAddWater}
                onQuickSteps={(delta) => handleSetSteps(dailyLog.steps + delta)}
                onQuickLogFoods={handleLogFoods}
                onUpdateGoals={handleUpdateGoals}
                recentLogs={recentLogs}
                weightEntries={weightEntries}
                onLogWeight={handleLogWeight}
                onNavigate={(p) => setActiveTab(p)}
                stepStatus={{
                  active: stepTracker.active,
                  sensorLive: stepTracker.sensorLive,
                  needsSessionGesture: stepTracker.needsSessionGesture,
                  onEnable: stepTracker.requestAndEnable,
                  onEnterPocketMode: stepTracker.enterPocketMode,
                }}
              />
            )}

            {activeTab === 'activity' && (
              <ActivityPage
                profile={profile}
                todayLog={dailyLog}
                recentLogs={recentLogs}
                onAddWater={handleAddWater}
                onRemoveWaterEvent={handleRemoveWaterEvent}
                onSetSteps={handleSetSteps}
                onChangeUnitSystem={handleChangeUnitSystem}
                stepTracker={{
                  supported: stepTracker.supported,
                  alwaysOn: stepTracker.alwaysOn,
                  permission: stepTracker.permission,
                  active: stepTracker.active,
                  sensorLive: stepTracker.sensorLive,
                  needsSessionGesture: stepTracker.needsSessionGesture,
                  statusMessage: stepTracker.statusMessage,
                  sessionSteps: stepTracker.sessionSteps,
                  lastPeak: stepTracker.lastPeak,
                  sensitivity: stepTracker.sensitivity,
                  onChangeSensitivity: stepTracker.setSensitivity,
                  wakeLockSupported: stepTracker.wakeLockSupported,
                  keepScreenOn: stepTracker.keepScreenOn,
                  wakeLockActive: stepTracker.wakeLockActive,
                  onToggleKeepScreenOn: stepTracker.toggleKeepScreenOn,
                  audioKeepAlive: stepTracker.audioKeepAlive,
                  audioKeepAliveActive: stepTracker.audioKeepAliveActive,
                  onToggleAudioKeepAlive: stepTracker.toggleAudioKeepAlive,
                  onEnterPocketMode: stepTracker.enterPocketMode,
                  onToggleAlwaysOn: stepTracker.toggleAlwaysOn,
                  onEnable: stepTracker.requestAndEnable,
                  onPause: stepTracker.pauseTracking,
                }}
              />
            )}

            {activeTab === 'shop' && (
              <ItemShopPage
                profile={profile}
                onBuyItems={handleBuyItems}
                onEquipSlot={handleEquipSlot}
              />
            )}

            {activeTab === 'profile' && (
              <ProfilePage
                profile={profile}
                todayLog={dailyLog}
                recentLogs={recentLogs}
                weightEntries={weightEntries}
                onSwitchCharacter={handleSwitchCharacter}
                onEquipSlot={handleEquipSlot}
                onBuyItems={handleBuyItems}
                onLogWeight={handleLogWeight}
                onChangeUnitSystem={handleChangeUnitSystem}
                onUpdateGoals={handleUpdateGoals}
                onRetakeQuiz={() => setShowQuiz(true)}
                isGuest={isLocalSession}
                signingIn={signingIn || loadingProfile}
                authError={authError}
                onSignIn={handleSignIn}
                onExitSession={handleExitSession}
              />
            )}
          </Suspense>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-sky-200/[0.09] bg-[#0B111A]/95 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
          {activeNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const activeCls =
              item.id === 'dashboard'
                ? 'bg-[#2EE58B]/14 text-[#2EE58B]'
                : item.id === 'activity'
                ? 'bg-sky-500/14 text-sky-300'
                : item.id === 'shop'
                ? 'bg-amber-500/14 text-amber-300'
                : 'bg-violet-500/14 text-violet-300';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-1 max-w-[92px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? activeCls
                    : 'text-[#6E8277] active:bg-white/[0.05]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Reward / Activity Toast */}
      {toast && (
        <div className="fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#2EE58B]/40 bg-[#13211B] px-4 py-2.5 text-xs font-medium text-[#F1F5F3] shadow-lg lg:bottom-6 max-w-[92vw] text-center">
          {toast}
        </div>
      )}

      <Suspense fallback={null}>
        {/* Personality Quiz Modal */}
        {showQuiz && (
          <PersonalityQuizModal
            initialBio={profile.biometrics}
            initialUnit={profile.unitSystem}
            canCancel={profile.quizCompleted}
            onCancel={() => setShowQuiz(false)}
            isGuest={isLocalSession}
            signingIn={signingIn || loadingProfile}
            authError={authError}
            onSignIn={handleSignIn}
            onComplete={handleCompleteQuiz}
          />
        )}

        {/* Multi-Mode Food Logger Modal */}
        {loggerState && (
          <FoodLoggerModal
            defaultMealType={loggerState.meal}
            initialTab={loggerState.tab}
            date={selectedDate}
            unitSystem={profile.unitSystem}
            onClose={() => setLoggerState(null)}
            onLogFoods={handleLogFoods}
          />
        )}
      </Suspense>

      {/* Merge Local Progress Prompt (when signing into an existing account after using guest mode) */}
      {pendingMerge && firebaseUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#060908]/85 p-0 sm:items-center sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-white/[0.12] border-b-0 sm:border-b bg-[#0F1512] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#F1F5F3]">
                Import Local Progress?
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#9BB0A5]">
                You have unsynced meals, water, steps, or weigh-ins saved on this device from local mode. Would you like to merge them into your signed-in account?
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={mergingGuest}
                onClick={handleMergeGuestIntoCloud}
                className="flex-1 rounded-xl bg-[#2EE58B] px-4 py-2.5 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50"
              >
                {mergingGuest ? 'Merging…' : 'Merge Local Data'}
              </button>
              <button
                type="button"
                disabled={mergingGuest}
                onClick={handleDiscardGuestAfterSignIn}
                className="flex-1 rounded-xl border border-white/[0.12] bg-[#17201C] px-4 py-2.5 text-xs font-medium text-[#9BB0A5] hover:text-[#F1F5F3] disabled:opacity-50"
              >
                Keep Cloud Account Only
              </button>
            </div>
          </div>
        </div>
      )}

      <PocketStepOverlay
        open={stepTracker.pocketMode}
        steps={dailyLog.steps}
        stepTarget={profile.targets.steps}
        sessionSteps={stepTracker.sessionSteps}
        sensorLive={stepTracker.sensorLive}
        wakeLockActive={stepTracker.wakeLockActive}
        audioKeepAlive={stepTracker.audioKeepAlive}
        audioKeepAliveActive={stepTracker.audioKeepAliveActive}
        onToggleAudioKeepAlive={stepTracker.toggleAudioKeepAlive}
        onExit={stepTracker.exitPocketMode}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VitaVentureApp />
    </ErrorBoundary>
  );
}
