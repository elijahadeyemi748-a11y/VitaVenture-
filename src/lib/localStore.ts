import {
  DailyLog,
  FoodEntry,
  UnitSystem,
  UserProfile,
  WeightEntry,
} from '../types/app';
import { buildEmptyDailyLog, defaultBiometrics, sanitizeId } from './firebase';
import { calculateTargets, todayIso } from '../utils/nutrition';

const GUEST_STORAGE_KEY = 'nutriquest_guest_data_v1';
const GUEST_ACTIVE_KEY = 'nutriquest_guest_active';

interface GuestStoreData {
  profile: UserProfile | null;
  logs: Record<string, DailyLog>;
  foodEntries: FoodEntry[];
  weights: WeightEntry[];
}

function readStore(): GuestStoreData {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) {
      return { profile: null, logs: {}, foodEntries: [], weights: [] };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { profile: null, logs: {}, foodEntries: [], weights: [] };
    }
    return {
      profile: parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : null,
      logs: parsed.logs && typeof parsed.logs === 'object' && !Array.isArray(parsed.logs) ? parsed.logs : {},
      foodEntries: Array.isArray(parsed.foodEntries) ? parsed.foodEntries : [],
      weights: Array.isArray(parsed.weights) ? parsed.weights : [],
    };
  } catch {
    return { profile: null, logs: {}, foodEntries: [], weights: [] };
  }
}

function writeStore(data: GuestStoreData): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to save local guest data:', err);
  }
}

export function isGuestModeActive(): boolean {
  try {
    return localStorage.getItem(GUEST_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuestModeActive(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(GUEST_ACTIVE_KEY, '1');
    } else {
      localStorage.removeItem(GUEST_ACTIVE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getLocalProfile(): UserProfile | null {
  return readStore().profile;
}

export function createLocalGuestProfile(unitSystem: UnitSystem = 'imperial'): UserProfile {
  const bio = defaultBiometrics();
  const profile: UserProfile = {
    uid: 'guest_local',
    displayName: 'Guest Explorer',
    email: '',
    photoURL: '',
    unitSystem,
    quizCompleted: false,
    characterId: 'sproutling',
    characterXp: { sproutling: 0 },
    xp: 0,
    level: 1,
    coins: 200,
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
  };

  const store = readStore();
  store.profile = profile;
  writeStore(store);
  return profile;
}

export function updateLocalProfileFields(
  updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'createdAt' | 'updatedAt'>>
): UserProfile | null {
  const store = readStore();
  if (!store.profile) return null;
  store.profile = { ...store.profile, ...updates };
  writeStore(store);
  return store.profile;
}

export function getOrCreateLocalDailyLog(date: string): DailyLog {
  const store = readStore();
  return store.logs[date] || buildEmptyDailyLog('guest_local', date);
}

export function saveLocalDailyLog(log: DailyLog): void {
  const store = readStore();
  store.logs[log.date] = {
    ...log,
    ownerId: 'guest_local',
    waterEvents: (log.waterEvents || []).slice(-30),
  };
  writeStore(store);
}

export function getLocalRecentDailyLogs(count = 7): DailyLog[] {
  const store = readStore();
  return Object.values(store.logs)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-count);
}

export function getLocalFoodEntriesForDate(date: string): FoodEntry[] {
  return readStore().foodEntries.filter((f) => f.date === date);
}

export function addLocalFoodEntry(
  entry: Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): FoodEntry {
  const store = readStore();
  const id = sanitizeId(`food_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const saved: FoodEntry = {
    ...entry,
    id,
    ownerId: 'guest_local',
  };
  store.foodEntries.push(saved);
  writeStore(store);
  return saved;
}

export function updateLocalFoodEntry(
  entryId: string,
  updates: Partial<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): FoodEntry | null {
  const store = readStore();
  const idx = store.foodEntries.findIndex((f) => f.id === entryId);
  if (idx === -1) return null;
  const next: FoodEntry = {
    ...store.foodEntries[idx],
    ...updates,
    id: entryId,
    ownerId: 'guest_local',
  };
  store.foodEntries[idx] = next;
  writeStore(store);
  return next;
}

export function deleteLocalFoodEntry(entryId: string): void {
  const store = readStore();
  store.foodEntries = store.foodEntries.filter((f) => f.id !== entryId);
  writeStore(store);
}

export function getLocalWeightEntries(count = 30): WeightEntry[] {
  return readStore()
    .weights.sort((a, b) => a.date.localeCompare(b.date))
    .slice(-count);
}

export function addLocalWeightEntry(
  weightKg: number,
  note = '',
  date = todayIso()
): WeightEntry {
  const store = readStore();
  const id = sanitizeId(`w_${date}_${Date.now()}`);
  const saved: WeightEntry = {
    id,
    ownerId: 'guest_local',
    date,
    weightKg: Math.round(weightKg * 100) / 100,
    note: note.slice(0, 200),
  };
  store.weights.push(saved);
  writeStore(store);
  return saved;
}

export function getLocalGuestSnapshot(): GuestStoreData {
  return readStore();
}

export function clearLocalGuestData(): void {
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    localStorage.removeItem(GUEST_ACTIVE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasLocalGuestProgress(snap: GuestStoreData): boolean {
  if (!snap.profile) return false;
  if (snap.foodEntries.length > 0 || snap.weights.length > 0) return true;
  if (snap.profile.quizCompleted) return true;
  return Object.values(snap.logs).some((l) => l.waterMl > 0 || l.steps > 0 || l.caloriesIn > 0);
}

