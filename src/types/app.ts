export type UnitSystem = 'imperial' | 'metric';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodSource = 'ai_text' | 'ai_photo' | 'usda_search' | 'barcode' | 'manual';
export type AccessorySlot = 'head' | 'face' | 'neck' | 'prop' | 'aura';
export type HolidayTheme =
  | 'everyday'
  | 'christmas'
  | 'hanukkah'
  | 'new_years'
  | 'lunar_new_year'
  | 'valentines'
  | 'st_patricks'
  | 'easter'
  | 'earth_day'
  | 'cinco_de_mayo'
  | 'fourth_of_july'
  | 'summer_solstice'
  | 'halloween'
  | 'diwali'
  | 'thanksgiving';

export interface Micronutrients {
  sodiumMg: number;
  potassiumMg: number;
  calciumMg: number;
  ironMg: number;
  vitaminAMcg: number;
  vitaminCMg: number;
  vitaminDMcg: number;
  vitaminEMg: number;
  vitaminKMcg: number;
  thiaminMg: number;
  riboflavinMg: number;
  niacinMg: number;
  pantothenicMg: number;
  vitaminB6Mg: number;
  folateMcg: number;
  vitaminB12Mcg: number;
  cholineMg: number;
  magnesiumMg: number;
  phosphorusMg: number;
  zincMg: number;
  copperMg: number;
  manganeseMg: number;
  seleniumMcg: number;
  omega3G: number;
}

export interface EquippedAccessories {
  head: string;
  face: string;
  neck: string;
  prop: string;
  aura: string;
}

export interface UserStats {
  totalMealsLogged: number;
  totalBarcodeScans: number;
  totalAiAnalyses: number;
  totalSteps: number;
  totalWaterMl: number;
  daysHitCalorieGoal: number;
  daysHitProteinGoal: number;
  daysHitWaterGoal: number;
  daysHitStepGoal: number;
}

export interface UserBiometrics {
  age: number;
  sex: 'male' | 'female' | 'other';
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: string;
  paceKgPerWeek: number;
  primaryGoal: string;
  dietStyle: string;
  mainObstacle: string;
  mealTiming: string;
  stressLevel: string;
  accountability: string;
}

export interface UserTargets extends Micronutrients {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterMl: number;
  steps: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  unitSystem: UnitSystem;
  quizCompleted: boolean;
  characterId: string;
  characterXp?: Record<string, number>;
  xp: number;
  level: number;
  coins: number;
  totalCoinsEarned: number;
  streakDays: number;
  bestStreak: number;
  lastLogDate: string;
  ownedAccessoryIds: string[];
  equipped: EquippedAccessories;
  unlockedAchievementIds: string[];
  stats: UserStats;
  biometrics: UserBiometrics;
  targets: UserTargets;
  createdAt?: any;
  updatedAt?: any;
}

export interface WaterEvent {
  id: string;
  ml: number;
  label: string;
  time: string;
}

export interface GoalRewardsClaimed {
  calories: boolean;
  protein: boolean;
  water: boolean;
  steps: boolean;
}

export interface DailyLog {
  ownerId: string;
  date: string;
  waterMl: number;
  waterEvents: WaterEvent[];
  steps: number;
  caloriesBurnedSteps: number;
  caloriesIn: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  goalRewardsClaimed: GoalRewardsClaimed;
  createdAt?: any;
  updatedAt?: any;
}

export interface FoodEntry {
  id?: string;
  ownerId: string;
  date: string;
  mealType: MealType;
  source: FoodSource;
  name: string;
  brand: string;
  servingLabel: string;
  servingGrams: number;
  servings: number;
  barcode: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  saturatedFatG: number;
  cholesterolMg: number;
  micros: Micronutrients;
  createdAt?: any;
  updatedAt?: any;
}

export interface WeightEntry {
  id?: string;
  ownerId: string;
  date: string;
  weightKg: number;
  note: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface FoodSourceCitation {
  title: string;
  url: string;
}

export interface FoodServingOption {
  label: string;
  grams: number;
}

export interface UsdaReferenceMatch {
  fdcId: string;
  name: string;
  dataType: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  saturatedFatG: number;
  cholesterolMg: number;
  micros: Micronutrients;
}

export interface NormalizedFoodResult {
  id: string;
  name: string;
  brand: string;
  barcode: string;
  servingLabel: string;
  servingGrams: number;
  servingOptions?: FoodServingOption[];
  source: FoodSource;
  dataType?: string;
  confidence?: 'high' | 'medium' | 'estimated';
  verifiedBy?: string;
  sources?: FoodSourceCitation[];
  reasoning?: string;
  atwaterCalories?: number;
  labelDate?: string;
  isStaleLabel?: boolean;
  usdaMatch?: UsdaReferenceMatch;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  saturatedFatG: number;
  cholesterolMg: number;
  micros: Micronutrients;
}

export type CharacterClassId = 'emerald' | 'solar' | 'tide' | 'iron' | 'astral';
export type BodyShape = 'round' | 'leaf' | 'crystal' | 'fox' | 'owl' | 'bear' | 'ghost';

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  classId: CharacterClassId;
  classLabel: string;
  primaryGoalMatch: string;
  dietMatch: string;
  obstacleMatch: string;
  bodyShape: BodyShape;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  eyeColor: string;
  accentColor: string;
  perkLabel: string;
  perkBonus: {
    xpOnLog?: number;
    coinsOnGoal?: number;
    waterBonus?: number;
    stepBonus?: number;
    proteinBonus?: number;
  };
  unlockLevel: number;
  lore: string;
}

export interface AccessoryItem {
  id: string;
  name: string;
  slot: AccessorySlot;
  holiday: HolidayTheme;
  price: number;
  rarity: 'Common' | 'Rare' | 'Seasonal' | 'Epic';
  description: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'Logging' | 'Movement' | 'Hydration' | 'Progression' | 'Style';
  coinReward: number;
  xpReward: number;
  check: (profile: UserProfile, log: DailyLog) => { unlocked: boolean; progress: number; target: number };
}
