import {
  FoodEntry,
  Micronutrients,
  UnitSystem,
  UserBiometrics,
  UserTargets,
} from '../types/app';

export const ML_PER_OZ = 29.5735;
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const KM_PER_MI = 1.60934;

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateIso(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatReadableDate(iso: string): string {
  if (iso === todayIso()) return 'Today';
  if (iso === shiftDateIso(todayIso(), -1)) return 'Yesterday';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// ---- Unit Conversion Helpers ----
export function mlToOz(ml: number): number {
  return Math.round((ml / ML_PER_OZ) * 10) / 10;
}

export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_OZ);
}

export function formatWater(ml: number, unit: UnitSystem): string {
  if (unit === 'imperial') return `${Math.round(ml / ML_PER_OZ)} oz`;
  if (ml >= 1000) return `${(ml / 1000).toFixed(2)} L`;
  return `${Math.round(ml)} ml`;
}

export function kgToLbs(kg: number): number {
  return Math.round((kg / KG_PER_LB) * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round(lbs * KG_PER_LB * 100) / 100;
}

export function formatWeight(kg: number, unit: UnitSystem): string {
  if (unit === 'imperial') return `${kgToLbs(kg).toFixed(1)} lbs`;
  return `${kg.toFixed(1)} kg`;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalIn = cm / CM_PER_IN;
  const feet = Math.floor(totalIn / 12);
  const inches = Math.round(totalIn % 12);
  if (inches === 12) return { feet: feet + 1, inches: 0 };
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * CM_PER_IN * 10) / 10;
}

export function formatHeight(cm: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    const { feet, inches } = cmToFtIn(cm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(cm)} cm`;
}

export function stepsToDistance(steps: number, heightCm: number, unit: UnitSystem): { value: number; label: string } {
  // Average stride length ≈ 41.4% of height (meters)
  const strideM = (heightCm / 100) * 0.414;
  const km = (steps * strideM) / 1000;
  if (unit === 'imperial') {
    const mi = km / KM_PER_MI;
    return { value: Math.round(mi * 100) / 100, label: `${mi.toFixed(2)} mi` };
  }
  return { value: Math.round(km * 100) / 100, label: `${km.toFixed(2)} km` };
}

export function estimateStepCalories(steps: number, weightKg: number): number {
  // Approx 0.0005 kcal per step per kg body weight (≈ 35–45 kcal per 1,000 steps)
  return Math.round(steps * weightKg * 0.00055);
}

// ---- XP / Level Math (Level 1 -> Level 50 in ~8–10 months of daily tracking) ----
// Active daily user earns ~450–560 XP/day (meals + water + steps + 4 daily quests).
// Formula: 52 * (level - 1)^2.02 => Level 50 ≈ 134,825 XP (~241–300 days = 8.0–10.0 months).
export const MAX_CHARACTER_LEVEL = 50;
export const EVOLUTION_MILESTONES = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50] as const;

export function xpThresholdForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.floor(level)));
  if (clamped <= 1) return 0;
  return Math.round(52 * Math.pow(clamped - 1, 2.02));
}

export function levelFromXp(xp: number): number {
  const safeXp = Math.max(0, Number(xp) || 0);
  let lvl = 1;
  while (lvl < MAX_CHARACTER_LEVEL && safeXp >= xpThresholdForLevel(lvl + 1)) {
    lvl++;
  }
  return lvl;
}

export function getEvolutionTier(level: number): {
  tierIndex: number;
  tierLabel: string;
  milestoneLevel: number;
  nextMilestoneLevel: number | null;
} {
  const clamped = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.floor(level)));
  const tierIndex = clamped >= 50 ? 10 : Math.floor(clamped / 5);
  const labels = [
    'Rookie',       // 1–4
    'Apprentice',   // 5–9
    'Adept',        // 10–14
    'Veteran',      // 15–19
    'Champion',     // 20–24
    'Heroic',       // 25–29
    'Master',       // 30–34
    'Grandmaster',  // 35–39
    'Ascended',     // 40–44
    'Mythic',       // 45–49
    'Legend',       // 50
  ];
  const milestoneLevel = tierIndex === 0 ? 1 : tierIndex * 5;
  const nextMilestoneLevel = clamped >= MAX_CHARACTER_LEVEL ? null : (tierIndex + 1) * 5;
  return {
    tierIndex,
    tierLabel: labels[tierIndex] || 'Rookie',
    milestoneLevel,
    nextMilestoneLevel,
  };
}

export function xpProgressInLevel(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  percent: number;
  tierLabel: string;
  tierIndex: number;
  nextMilestoneLevel: number | null;
  isMaxLevel: boolean;
} {
  const level = levelFromXp(xp);
  const tier = getEvolutionTier(level);
  if (level >= MAX_CHARACTER_LEVEL) {
    return {
      level: MAX_CHARACTER_LEVEL,
      currentLevelXp: xpThresholdForLevel(MAX_CHARACTER_LEVEL),
      nextLevelXp: xpThresholdForLevel(MAX_CHARACTER_LEVEL),
      percent: 100,
      tierLabel: tier.tierLabel,
      tierIndex: tier.tierIndex,
      nextMilestoneLevel: null,
      isMaxLevel: true,
    };
  }
  const start = xpThresholdForLevel(level);
  const end = xpThresholdForLevel(level + 1);
  const currentLevelXp = Math.max(0, Math.round(xp) - start);
  const nextLevelXp = Math.max(1, end - start);
  const percent = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    percent,
    tierLabel: tier.tierLabel,
    tierIndex: tier.tierIndex,
    nextMilestoneLevel: tier.nextMilestoneLevel,
    isMaxLevel: false,
  };
}

export function getCharacterXp(
  profile: { characterId: string; xp: number; characterXp?: Record<string, number> },
  characterId = profile.characterId
): number {
  const map = profile.characterXp;
  if (map && typeof map[characterId] === 'number' && Number.isFinite(map[characterId])) {
    return Math.max(0, map[characterId]);
  }
  // Backward compatibility: older profiles before per-character XP assign total XP to their active companion
  return characterId === profile.characterId ? Math.max(0, profile.xp || 0) : 0;
}

export function getCharacterLevel(
  profile: { characterId: string; xp: number; characterXp?: Record<string, number> },
  characterId = profile.characterId
): number {
  return levelFromXp(getCharacterXp(profile, characterId));
}

// ---- Empty & Helper Micronutrients (24 Essential Nutrients) ----
export type MicronutrientGroup = 'vitamin' | 'mineral' | 'fat';

export function emptyMicros(): Micronutrients {
  return {
    sodiumMg: 0,
    potassiumMg: 0,
    calciumMg: 0,
    ironMg: 0,
    vitaminAMcg: 0,
    vitaminCMg: 0,
    vitaminDMcg: 0,
    vitaminEMg: 0,
    vitaminKMcg: 0,
    thiaminMg: 0,
    riboflavinMg: 0,
    niacinMg: 0,
    pantothenicMg: 0,
    vitaminB6Mg: 0,
    folateMcg: 0,
    vitaminB12Mcg: 0,
    cholineMg: 0,
    magnesiumMg: 0,
    phosphorusMg: 0,
    zincMg: 0,
    copperMg: 0,
    manganeseMg: 0,
    seleniumMcg: 0,
    omega3G: 0,
  };
}

export function normalizeMicros(raw?: Partial<Micronutrients> | null): Micronutrients {
  const base = emptyMicros();
  if (!raw) return base;
  for (const key of Object.keys(base) as Array<keyof Micronutrients>) {
    const val = Number(raw[key]);
    base[key] = Number.isFinite(val) && val > 0 ? val : 0;
  }
  return base;
}

export function scaleMicros(
  raw: Partial<Micronutrients> | null | undefined,
  multiplier: number,
  decimals = 2
): Micronutrients {
  const base = normalizeMicros(raw);
  const factor = Math.pow(10, decimals);
  const out = emptyMicros();
  for (const key of Object.keys(out) as Array<keyof Micronutrients>) {
    out[key] = Math.round(base[key] * multiplier * factor) / factor;
  }
  return out;
}

export function computeAtwaterCalories(
  proteinG: number,
  carbsG: number,
  fatG: number,
  fiberG = 0
): number {
  const p = Math.max(0, Number(proteinG) || 0);
  const c = Math.max(0, Number(carbsG) || 0);
  const f = Math.max(0, Number(fatG) || 0);
  const fib = Math.min(c, Math.max(0, Number(fiberG) || 0));
  const netCarbs = Math.max(0, c - fib);
  return Math.round(p * 4 + netCarbs * 4 + fib * 2 + f * 9);
}

/** Validates standard GS1 mod-10 check digit for UPC-A (12), EAN-13 (13), EAN-8 (8), and GTIN-14 (14). */
export function verifyBarcodeCheckDigit(raw: string): boolean | null {
  const digits = raw.replace(/[^0-9]/g, '');
  if (![8, 12, 13, 14].includes(digits.length)) return null;
  let sum = 0;
  const len = digits.length;
  for (let i = 0; i < len - 1; i++) {
    const d = Number(digits[len - 2 - i]);
    sum += i % 2 === 0 ? d * 3 : d;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[len - 1]);
}

/** Keeps digits and at most a single decimal point so Number(val) never silently becomes NaN. */
export function sanitizeDecimalInput(raw: string, maxLength = 8): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  const singleDot =
    firstDot === -1
      ? cleaned
      : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  return singleDot.slice(0, maxLength);
}

export function sumFoodEntries(entries: FoodEntry[]): {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  saturatedFatG: number;
  cholesterolMg: number;
  micros: Micronutrients;
} {
  const micros = emptyMicros();
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;
  let sugarG = 0;
  let saturatedFatG = 0;
  let cholesterolMg = 0;

  for (const e of entries) {
    calories += e.calories || 0;
    proteinG += e.proteinG || 0;
    carbsG += e.carbsG || 0;
    fatG += e.fatG || 0;
    fiberG += e.fiberG || 0;
    sugarG += e.sugarG || 0;
    saturatedFatG += e.saturatedFatG || 0;
    cholesterolMg += e.cholesterolMg || 0;
    if (e.micros) {
      for (const key of Object.keys(micros) as Array<keyof Micronutrients>) {
        micros[key] += Number(e.micros[key]) || 0;
      }
    }
  }

  const r1 = (n: number) => Math.round(n * 10) / 10;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const roundedMicros = emptyMicros();
  for (const key of Object.keys(roundedMicros) as Array<keyof Micronutrients>) {
    const isTinyUnit =
      key === 'vitaminB12Mcg' ||
      key === 'thiaminMg' ||
      key === 'riboflavinMg' ||
      key === 'vitaminB6Mg' ||
      key === 'copperMg' ||
      key === 'manganeseMg' ||
      key === 'omega3G';
    roundedMicros[key] = isTinyUnit ? r2(micros[key]) : r1(micros[key]);
  }
  return {
    calories: Math.round(calories),
    proteinG: r1(proteinG),
    carbsG: r1(carbsG),
    fatG: r1(fatG),
    fiberG: r1(fiberG),
    sugarG: r1(sugarG),
    saturatedFatG: r1(saturatedFatG),
    cholesterolMg: r1(cholesterolMg),
    micros: roundedMicros,
  };
}

// ---- Personalized Target Calculation (Mifflin-St Jeor + NIH RDAs) ----
export interface MacroPercentages {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export const MACRO_BOUNDS = {
  proteinPct: { min: 10, max: 60 },
  carbsPct: { min: 5, max: 75 },
  fatPct: { min: 15, max: 75 },
} as const;

export const MACRO_PRESETS: Array<{ label: string; macros: MacroPercentages }> = [
  { label: 'Balanced', macros: { proteinPct: 30, carbsPct: 40, fatPct: 30 } },
  { label: 'High Protein', macros: { proteinPct: 40, carbsPct: 35, fatPct: 25 } },
  { label: 'Low Carb', macros: { proteinPct: 35, carbsPct: 20, fatPct: 45 } },
  { label: 'Athletic', macros: { proteinPct: 25, carbsPct: 50, fatPct: 25 } },
  { label: 'Keto', macros: { proteinPct: 25, carbsPct: 5, fatPct: 70 } },
];

export function estimateTdee(bio: UserBiometrics): number {
  const sexOffset = bio.sex === 'male' ? 5 : bio.sex === 'female' ? -161 : -78;
  const bmr = 10 * bio.weightKg + 6.25 * bio.heightCm - 5 * bio.age + sexOffset;
  const activityMap: Record<string, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    very_active: 1.725,
    athlete: 1.9,
  };
  return Math.round(bmr * (activityMap[bio.activityLevel] || 1.375));
}

export function getSignedWeeklyRateLbs(bio: UserBiometrics): number {
  const rawLbs = (bio.paceKgPerWeek || 0) / KG_PER_LB;
  const snapped = Math.round(rawLbs * 4) / 4; // 0.25 lb/wk increments
  const clamped = Math.min(2, Math.max(0, snapped));
  if (bio.primaryGoal === 'fat_loss') return clamped === 0 ? 0 : -clamped;
  if (bio.primaryGoal === 'muscle_gain') return clamped;
  if (bio.primaryGoal === 'recomp') return -0.25;
  return 0;
}

export function applySignedWeeklyRateLbs(bio: UserBiometrics, rateLbs: number): UserBiometrics {
  const clamped = Math.min(2, Math.max(-2, Math.round(rateLbs * 4) / 4));
  const paceKgPerWeek = Math.round(Math.abs(clamped) * KG_PER_LB * 100) / 100;
  let primaryGoal = 'maintenance';
  if (clamped < -0.01) primaryGoal = 'fat_loss';
  else if (clamped > 0.01) primaryGoal = 'muscle_gain';
  return {
    ...bio,
    paceKgPerWeek,
    primaryGoal,
  };
}

export function getDefaultMacroPercentages(dietStyle: string): MacroPercentages {
  if (dietStyle === 'high_protein') return { proteinPct: 35, carbsPct: 40, fatPct: 25 };
  if (dietStyle === 'low_carb') return { proteinPct: 32, carbsPct: 25, fatPct: 43 };
  if (dietStyle === 'plant_forward') return { proteinPct: 24, carbsPct: 48, fatPct: 28 };
  if (dietStyle === 'flexible') return { proteinPct: 26, carbsPct: 46, fatPct: 28 };
  return { proteinPct: 28, carbsPct: 45, fatPct: 27 };
}

export function getMacroPercentagesFromTargets(
  targets: Pick<UserTargets, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>
): MacroPercentages {
  const pCal = Math.max(0, (targets.proteinG || 0) * 4);
  const cCal = Math.max(0, (targets.carbsG || 0) * 4);
  const fCal = Math.max(0, (targets.fatG || 0) * 9);
  const total = pCal + cCal + fCal;
  if (total <= 0) return { proteinPct: 30, carbsPct: 40, fatPct: 30 };
  const proteinPct = Math.round((pCal / total) * 100);
  const fatPct = Math.round((fCal / total) * 100);
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);
  return { proteinPct, carbsPct, fatPct };
}

export function rebalanceMacroPercentages(
  current: MacroPercentages,
  changed: keyof MacroPercentages,
  rawNextVal: number
): MacroPercentages {
  const keys: Array<keyof MacroPercentages> = ['proteinPct', 'carbsPct', 'fatPct'];
  const others = keys.filter((k) => k !== changed);
  const [kA, kB] = others;

  const minSumOthers = MACRO_BOUNDS[kA].min + MACRO_BOUNDS[kB].min;
  const maxSumOthers = MACRO_BOUNDS[kA].max + MACRO_BOUNDS[kB].max;
  const effectiveMin = Math.max(MACRO_BOUNDS[changed].min, 100 - maxSumOthers);
  const effectiveMax = Math.min(MACRO_BOUNDS[changed].max, 100 - minSumOthers);
  const nextPrimary = Math.round(Math.min(effectiveMax, Math.max(effectiveMin, rawNextVal)));

  const remaining = 100 - nextPrimary;
  const curA = current[kA];
  const curB = current[kB];
  const curSum = curA + curB;

  let nextA: number;
  if (curSum > 0) {
    nextA = Math.round((curA / curSum) * remaining);
  } else {
    nextA = Math.round(remaining / 2);
  }

  // Clamp kA so both kA and kB stay within their min/max bounds
  const minA = Math.max(MACRO_BOUNDS[kA].min, remaining - MACRO_BOUNDS[kB].max);
  const maxA = Math.min(MACRO_BOUNDS[kA].max, remaining - MACRO_BOUNDS[kB].min);
  nextA = Math.min(maxA, Math.max(minA, nextA));
  const nextB = remaining - nextA;

  return {
    ...current,
    [changed]: nextPrimary,
    [kA]: nextA,
    [kB]: nextB,
  } as MacroPercentages;
}

export function calculateTargets(bio: UserBiometrics, customMacros?: MacroPercentages): UserTargets {
  const tdee = estimateTdee(bio);

  // Pace adjustment: 1 lb ≈ 3500 kcal (500 kcal/day per lb/wk); 1 kg ≈ 7700 kcal (1100 kcal/day per kg/wk)
  // Supports -2.0 lb/wk (-1000 kcal/day) up to +2.0 lb/wk (+1000 kcal/day)
  let delta = 0;
  if (bio.primaryGoal === 'fat_loss') {
    delta = -Math.min(1000, Math.round((bio.paceKgPerWeek || 0) * 1102.31));
  } else if (bio.primaryGoal === 'muscle_gain') {
    delta = Math.min(1000, Math.round((bio.paceKgPerWeek || 0) * 1102.31));
  } else if (bio.primaryGoal === 'recomp') {
    delta = -150;
  } else if (bio.primaryGoal === 'athletic' || bio.primaryGoal === 'maintenance') {
    delta = 0;
  }

  const floor = bio.sex === 'female' ? 1200 : 1400;
  const calories = Math.max(floor, Math.min(6000, Math.round(tdee + delta)));

  // Macro splits: explicit custom % if provided, else derived from dietary preference
  const split = customMacros ?? getDefaultMacroPercentages(bio.dietStyle);
  const totalPct = Math.max(1, split.proteinPct + split.carbsPct + split.fatPct);
  const proteinRatio = split.proteinPct / totalPct;
  const fatRatio = split.fatPct / totalPct;
  const carbsRatio = Math.max(0, 1 - proteinRatio - fatRatio);

  // Clamp strictly within Firestore target bounds
  const proteinG = Math.max(20, Math.min(600, Math.round((calories * proteinRatio) / 4)));
  const fatG = Math.max(15, Math.min(400, Math.round((calories * fatRatio) / 9)));
  const carbsG = Math.max(0, Math.min(1200, Math.round((calories * carbsRatio) / 4)));
  const fiberG = Math.max(20, Math.min(150, Math.round((calories / 1000) * 14)));

  // Water: ~35 ml per kg body weight (extra for active individuals)
  const activityWaterBonus =
    bio.activityLevel === 'very_active' || bio.activityLevel === 'athlete' ? 500 : bio.activityLevel === 'moderate' ? 250 : 0;
  const waterMl = Math.max(1800, Math.min(5000, Math.round((bio.weightKg * 35 + activityWaterBonus) / 50) * 50));

  const stepMap: Record<string, number> = {
    sedentary: 7000,
    light: 8500,
    moderate: 10000,
    very_active: 12000,
    athlete: 14000,
  };
  const steps = stepMap[bio.activityLevel] || 8500;

  // NIH Dietary Reference Intakes
  const isMale = bio.sex === 'male';
  return {
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    waterMl,
    steps,
    sodiumMg: 2300,
    potassiumMg: isMale ? 3400 : 2600,
    calciumMg: bio.age > 50 ? 1200 : 1000,
    ironMg: isMale ? 8 : bio.age < 51 ? 18 : 8,
    vitaminAMcg: isMale ? 900 : 700,
    vitaminCMg: isMale ? 90 : 75,
    vitaminDMcg: bio.age > 70 ? 20 : 15,
    vitaminEMg: 15,
    vitaminKMcg: isMale ? 120 : 90,
    thiaminMg: isMale ? 1.2 : 1.1,
    riboflavinMg: isMale ? 1.3 : 1.1,
    niacinMg: isMale ? 16 : 14,
    pantothenicMg: 5,
    vitaminB6Mg: bio.age > 50 ? (isMale ? 1.7 : 1.5) : 1.3,
    folateMcg: 400,
    vitaminB12Mcg: 2.4,
    cholineMg: isMale ? 550 : 425,
    magnesiumMg: isMale ? 420 : 320,
    phosphorusMg: 700,
    zincMg: isMale ? 11 : 8,
    copperMg: 0.9,
    manganeseMg: isMale ? 2.3 : 1.8,
    seleniumMcg: 55,
    omega3G: isMale ? 1.6 : 1.1,
  };
}

export const MICRONUTRIENT_META: Array<{
  key: keyof Micronutrients;
  label: string;
  unit: string;
  group: MicronutrientGroup;
  limitBased?: boolean;
}> = [
  // Vitamins (12)
  { key: 'vitaminAMcg', label: 'Vitamin A', unit: 'mcg', group: 'vitamin' },
  { key: 'vitaminCMg', label: 'Vitamin C', unit: 'mg', group: 'vitamin' },
  { key: 'vitaminDMcg', label: 'Vitamin D', unit: 'mcg', group: 'vitamin' },
  { key: 'vitaminEMg', label: 'Vitamin E', unit: 'mg', group: 'vitamin' },
  { key: 'vitaminKMcg', label: 'Vitamin K', unit: 'mcg', group: 'vitamin' },
  { key: 'thiaminMg', label: 'Vitamin B1', unit: 'mg', group: 'vitamin' },
  { key: 'riboflavinMg', label: 'Vitamin B2', unit: 'mg', group: 'vitamin' },
  { key: 'niacinMg', label: 'Vitamin B3', unit: 'mg', group: 'vitamin' },
  { key: 'pantothenicMg', label: 'Vitamin B5', unit: 'mg', group: 'vitamin' },
  { key: 'vitaminB6Mg', label: 'Vitamin B6', unit: 'mg', group: 'vitamin' },
  { key: 'folateMcg', label: 'Folate (B9)', unit: 'mcg', group: 'vitamin' },
  { key: 'vitaminB12Mcg', label: 'Vitamin B12', unit: 'mcg', group: 'vitamin' },
  // Minerals & Choline (11)
  { key: 'calciumMg', label: 'Calcium', unit: 'mg', group: 'mineral' },
  { key: 'ironMg', label: 'Iron', unit: 'mg', group: 'mineral' },
  { key: 'magnesiumMg', label: 'Magnesium', unit: 'mg', group: 'mineral' },
  { key: 'phosphorusMg', label: 'Phosphorus', unit: 'mg', group: 'mineral' },
  { key: 'potassiumMg', label: 'Potassium', unit: 'mg', group: 'mineral' },
  { key: 'sodiumMg', label: 'Sodium', unit: 'mg', group: 'mineral', limitBased: true },
  { key: 'zincMg', label: 'Zinc', unit: 'mg', group: 'mineral' },
  { key: 'copperMg', label: 'Copper', unit: 'mg', group: 'mineral' },
  { key: 'manganeseMg', label: 'Manganese', unit: 'mg', group: 'mineral' },
  { key: 'seleniumMcg', label: 'Selenium', unit: 'mcg', group: 'mineral' },
  { key: 'cholineMg', label: 'Choline', unit: 'mg', group: 'mineral' },
  // Essential Fatty Acid (1)
  { key: 'omega3G', label: 'Omega-3', unit: 'g', group: 'fat' },
];
