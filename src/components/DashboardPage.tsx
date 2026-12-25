import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Coins,
  Copy,
  Droplets,
  ExternalLink,
  FileText,
  Footprints,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getCharacterById } from '../data/characters';
import {
  DailyLog,
  FoodEntry,
  FoodSourceCitation,
  MealType,
  Micronutrients,
  NormalizedFoodResult,
  UserBiometrics,
  UserProfile,
  UserTargets,
  WeightEntry,
} from '../types/app';
import { GoalScalesEditor } from './GoalScales';
import { computeAdaptiveExpenditure } from '../utils/adaptiveExpenditure';
import { compressImageForAi } from '../utils/image';
import { parseApiJson } from '../utils/http';
import {
  calculateTargets,
  computeAtwaterCalories,
  formatReadableDate,
  formatWater,
  formatWeight,
  getCharacterXp,
  kgToLbs,
  lbsToKg,
  MAX_CHARACTER_LEVEL,
  MICRONUTRIENT_META,
  sanitizeDecimalInput,
  scaleMicros,
  shiftDateIso,
  stepsToDistance,
  sumFoodEntries,
  todayIso,
  xpProgressInLevel,
} from '../utils/nutrition';
import { CharacterAvatar } from './CharacterAvatar';

interface DashboardPageProps {
  profile: UserProfile;
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  dailyLog: DailyLog;
  foodEntries: FoodEntry[];
  onOpenLogger: (mealType: MealType, initialTab?: 'ai' | 'usda' | 'barcode' | 'manual') => void;
  onUpdateFood: (
    entryId: string,
    updates: Partial<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteFood: (entryId: string) => Promise<void>;
  onQuickWater: (ml: number, label: string) => Promise<void>;
  onQuickSteps: (delta: number) => Promise<void>;
  onQuickLogFoods: (
    entries: Array<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onUpdateGoals: (biometrics: UserBiometrics, targets: UserTargets) => Promise<void>;
  recentLogs?: DailyLog[];
  weightEntries?: WeightEntry[];
  onLogWeight?: (weightKg: number, note: string) => Promise<void>;
  onNavigate: (page: 'activity' | 'shop' | 'profile') => void;
  stepStatus?: {
    active: boolean;
    sensorLive: boolean;
    needsSessionGesture: boolean;
    onEnable: () => Promise<boolean>;
    onEnterPocketMode: () => Promise<void>;
  };
}

interface DailyInsightSuggestion {
  title: string;
  mealPrompt: string;
  estCalories: number;
  estProteinG: number;
  reason: string;
}

interface DailyInsightsResponse {
  statusLabel: string;
  summary: string;
  pacingTip: string;
  suggestions: DailyInsightSuggestion[];
}

const MEAL_SECTIONS: Array<{
  id: MealType;
  label: string;
  accentText: string;
  dotColor: string;
  headerBg: string;
  borderCls: string;
  addBtnCls: string;
}> = [
  {
    id: 'breakfast',
    label: 'Breakfast',
    accentText: 'text-amber-300',
    dotColor: 'bg-amber-400',
    headerBg: 'bg-amber-500/[0.06]',
    borderCls: 'border-amber-400/20',
    addBtnCls: 'text-amber-300 hover:bg-amber-500/15',
  },
  {
    id: 'lunch',
    label: 'Lunch',
    accentText: 'text-[#2EE58B]',
    dotColor: 'bg-[#2EE58B]',
    headerBg: 'bg-[#2EE58B]/[0.06]',
    borderCls: 'border-[#2EE58B]/20',
    addBtnCls: 'text-[#2EE58B] hover:bg-[#2EE58B]/15',
  },
  {
    id: 'dinner',
    label: 'Dinner',
    accentText: 'text-violet-300',
    dotColor: 'bg-violet-400',
    headerBg: 'bg-violet-500/[0.06]',
    borderCls: 'border-violet-400/20',
    addBtnCls: 'text-violet-300 hover:bg-violet-500/15',
  },
  {
    id: 'snack',
    label: 'Snacks',
    accentText: 'text-pink-300',
    dotColor: 'bg-pink-400',
    headerBg: 'bg-pink-500/[0.06]',
    borderCls: 'border-pink-400/20',
    addBtnCls: 'text-pink-300 hover:bg-pink-500/15',
  },
];

const MICRO_STYLE: Record<keyof Micronutrients, { color: string; group: 'vitamin' | 'mineral' | 'fat' }> = {
  // Vitamins (12)
  vitaminAMcg: { color: '#FB923C', group: 'vitamin' },
  vitaminCMg: { color: '#FACC15', group: 'vitamin' },
  vitaminDMcg: { color: '#F59E0B', group: 'vitamin' },
  vitaminEMg: { color: '#EAB308', group: 'vitamin' },
  vitaminKMcg: { color: '#4ADE80', group: 'vitamin' },
  thiaminMg: { color: '#FDBA74', group: 'vitamin' },
  riboflavinMg: { color: '#FDE047', group: 'vitamin' },
  niacinMg: { color: '#FCA5A5', group: 'vitamin' },
  pantothenicMg: { color: '#FCD34D', group: 'vitamin' },
  vitaminB6Mg: { color: '#F9A8D4', group: 'vitamin' },
  folateMcg: { color: '#34D399', group: 'vitamin' },
  vitaminB12Mcg: { color: '#F472B6', group: 'vitamin' },
  // Minerals & Choline (11)
  calciumMg: { color: '#818CF8', group: 'mineral' },
  ironMg: { color: '#F87171', group: 'mineral' },
  magnesiumMg: { color: '#A78BFA', group: 'mineral' },
  phosphorusMg: { color: '#60A5FA', group: 'mineral' },
  potassiumMg: { color: '#38BDF8', group: 'mineral' },
  sodiumMg: { color: '#FB7185', group: 'mineral' },
  zincMg: { color: '#2DD4BF', group: 'mineral' },
  copperMg: { color: '#FB923C', group: 'mineral' },
  manganeseMg: { color: '#C084FC', group: 'mineral' },
  seleniumMcg: { color: '#22D3EE', group: 'mineral' },
  cholineMg: { color: '#93C5FD', group: 'mineral' },
  // Essential Fatty Acid (1)
  omega3G: { color: '#34D399', group: 'fat' },
};

const SOURCE_LABELS: Record<FoodEntry['source'], string> = {
  usda_search: 'USDA DB',
  barcode: 'Barcode',
  ai_photo: 'AI Photo',
  ai_text: 'AI Text',
  manual: 'Manual',
};

const BIWEEKLY_WEIGHT_INTERVAL_DAYS = 14;

function extractIsoDate(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const m = raw.match(/\d{4}-\d{2}-\d{2}/);
    return m ? m[0] : null;
  }
  if (typeof raw === 'object') {
    const anyObj = raw as { toDate?: () => Date; seconds?: number };
    if (typeof anyObj.toDate === 'function') {
      return anyObj.toDate().toISOString().slice(0, 10);
    }
    if (typeof anyObj.seconds === 'number') {
      return new Date(anyObj.seconds * 1000).toISOString().slice(0, 10);
    }
  }
  return null;
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = new Date(y1, m1 - 1, d1).getTime();
  const t2 = new Date(y2, m2 - 1, d2).getTime();
  return Math.floor((t2 - t1) / 86400000);
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  profile,
  selectedDate,
  onChangeDate,
  dailyLog,
  foodEntries,
  onOpenLogger,
  onUpdateFood,
  onDeleteFood,
  onQuickWater,
  onQuickSteps,
  onQuickLogFoods,
  onUpdateGoals,
  recentLogs = [],
  weightEntries = [],
  onLogWeight,
  onNavigate,
  stepStatus,
}) => {
  const char = getCharacterById(profile.characterId);
  const xpInfo = xpProgressInLevel(getCharacterXp(profile));
  const totals = useMemo(() => sumFoodEntries(foodEntries), [foodEntries]);
  const unit = profile.unitSystem;
  const adaptiveEstimate = useMemo(
    () =>
      computeAdaptiveExpenditure(
        profile.biometrics,
        profile.targets,
        recentLogs.length > 0 ? recentLogs : [dailyLog],
        weightEntries
      ),
    [profile.biometrics, profile.targets, recentLogs, dailyLog, weightEntries]
  );

  // Inline Quick AI Calorie Tracker state
  const [quickMeal, setQuickMeal] = useState<MealType>(() => {
    const h = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 16) return 'lunch';
    if (h < 21) return 'dinner';
    return 'snack';
  });
  const [quickText, setQuickText] = useState('');
  const [quickPhotoDataUrl, setQuickPhotoDataUrl] = useState<string | null>(null);
  const [quickPhotoMime, setQuickPhotoMime] = useState('image/jpeg');
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickLogging, setQuickLogging] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickNote, setQuickNote] = useState<string | null>(null);
  const [quickResults, setQuickResults] = useState<NormalizedFoodResult[]>([]);
  const [quickMultipliers, setQuickMultipliers] = useState<Record<string, number>>({});
  const [quickRefine, setQuickRefine] = useState('');
  const [quickRefining, setQuickRefining] = useState(false);
  const [quickWebVerify, setQuickWebVerify] = useState(true);
  const [quickMode, setQuickMode] = useState<'meal' | 'label'>('meal');
  const [quickVerifiedBy, setQuickVerifiedBy] = useState<string | null>(null);
  const [quickSources, setQuickSources] = useState<FoodSourceCitation[]>([]);
  const [quickExpandedIds, setQuickExpandedIds] = useState<Record<string, boolean>>({});
  const [showGoalScales, setShowGoalScales] = useState(false);
  const quickFileRef = useRef<HTMLInputElement | null>(null);

  // AI Daily Nutrition Coach state
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coachData, setCoachData] = useState<DailyInsightsResponse | null>(null);

  // Logged food inspection & editing state
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [editScale, setEditScale] = useState('1');
  const [editMealType, setEditMealType] = useState<MealType>('lunch');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editFiber, setEditFiber] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Micronutrient tap-to-inspect contributor state
  const [selectedMicroKey, setSelectedMicroKey] = useState<keyof Micronutrients | null>(null);

  // Quiet optional 2-week weight check-in state (never modal or popup)
  const [weightInput, setWeightInput] = useState<string>(() =>
    unit === 'imperial'
      ? String(kgToLbs(profile.biometrics.weightKg))
      : String(Math.round(profile.biometrics.weightKg * 10) / 10)
  );
  const [weightSaving, setWeightSaving] = useState(false);
  const [weightCheckError, setWeightCheckError] = useState<string | null>(null);
  const [weightSavedNote, setWeightSavedNote] = useState<string | null>(null);
  const [weightSessionDismissed, setWeightSessionDismissed] = useState(false);
  const [weightSnoozeTick, setWeightSnoozeTick] = useState(0);

  const biweeklyCheck = useMemo(() => {
    void weightSnoozeTick;
    if (!onLogWeight) {
      return { visible: false, lastLabel: '', daysSince: 0 };
    }
    const today = todayIso();
    let newestEntryDate: string | null = null;
    for (const w of weightEntries) {
      if (w?.date && /^\d{4}-\d{2}-\d{2}$/.test(w.date)) {
        if (!newestEntryDate || w.date > newestEntryDate) {
          newestEntryDate = w.date;
        }
      }
    }

    const anchorKey = `vv_weight_anchor_${profile.uid}`;
    const snoozeKey = `vv_weight_snooze_${profile.uid}`;

    let referenceIso = newestEntryDate || extractIsoDate(profile.createdAt);
    if (!referenceIso) {
      try {
        const stored = localStorage.getItem(anchorKey);
        if (stored && /^\d{4}-\d{2}-\d{2}$/.test(stored)) {
          referenceIso = stored;
        } else {
          localStorage.setItem(anchorKey, today);
          referenceIso = today;
        }
      } catch {
        referenceIso = today;
      }
    }

    let snoozedUntil: string | null = null;
    try {
      const rawSnooze = localStorage.getItem(snoozeKey);
      if (rawSnooze && /^\d{4}-\d{2}-\d{2}$/.test(rawSnooze)) {
        snoozedUntil = rawSnooze;
      }
    } catch {
      snoozedUntil = null;
    }

    const isSnoozed = Boolean(snoozedUntil && today < snoozedUntil);
    const daysSince = Math.max(0, daysBetweenIso(referenceIso, today));
    const due = daysSince >= BIWEEKLY_WEIGHT_INTERVAL_DAYS && !isSnoozed && !weightSessionDismissed;

    return {
      visible: due || Boolean(weightSavedNote),
      lastLabel: newestEntryDate ? formatReadableDate(newestEntryDate) : 'Started 2+ weeks ago',
      daysSince,
    };
  }, [onLogWeight, profile.createdAt, profile.uid, weightEntries, weightSavedNote, weightSessionDismissed, weightSnoozeTick]);

  const handleSaveBiweeklyWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLogWeight) return;
    const raw = Number(weightInput);
    const minVal = unit === 'imperial' ? 45 : 20;
    const maxVal = unit === 'imperial' ? 1100 : 500;
    if (!Number.isFinite(raw) || raw < minVal || raw > maxVal) {
      setWeightCheckError(`Enter a weight between ${minVal} and ${maxVal} ${unit === 'imperial' ? 'lbs' : 'kg'}.`);
      return;
    }
    setWeightCheckError(null);
    setWeightSaving(true);
    try {
      const weightKg = unit === 'imperial' ? lbsToKg(raw) : Math.round(raw * 10) / 10;
      await onLogWeight(weightKg, '2-week optional check-in');
      try {
        localStorage.removeItem(`vv_weight_snooze_${profile.uid}`);
      } catch {
        // ignore storage errors
      }
      setWeightSavedNote(`Saved ${formatWeight(weightKg, unit)} — next check-in in 2 weeks.`);
    } catch (err: any) {
      setWeightCheckError(err?.message || 'Could not save weight right now.');
    } finally {
      setWeightSaving(false);
    }
  };

  const handleSkipTwoWeeks = () => {
    try {
      localStorage.setItem(`vv_weight_snooze_${profile.uid}`, shiftDateIso(todayIso(), BIWEEKLY_WEIGHT_INTERVAL_DAYS));
    } catch {
      // ignore storage errors
    }
    setWeightSavedNote(null);
    setWeightSessionDismissed(true);
    setWeightSnoozeTick((t) => t + 1);
  };

  const openEditEntry = (entry: FoodEntry) => {
    setEditingEntry(entry);
    setEditError(null);
    setEditScale('1');
    setEditMealType(entry.mealType);
    setEditCalories(String(Math.round(entry.calories || 0)));
    setEditProtein(String(Math.round((entry.proteinG || 0) * 10) / 10));
    setEditCarbs(String(Math.round((entry.carbsG || 0) * 10) / 10));
    setEditFat(String(Math.round((entry.fatG || 0) * 10) / 10));
    setEditFiber(String(Math.round((entry.fiberG || 0) * 10) / 10));
  };

  const applyEditScaleMultiplier = (mult: number) => {
    if (!editingEntry || !Number.isFinite(mult) || mult <= 0) return;
    setEditScale(String(Math.round(mult * 100) / 100));
    const r = (n: number) => Math.round((n || 0) * mult * 10) / 10;
    setEditCalories(String(Math.round((editingEntry.calories || 0) * mult)));
    setEditProtein(String(r(editingEntry.proteinG)));
    setEditCarbs(String(r(editingEntry.carbsG)));
    setEditFat(String(r(editingEntry.fatG)));
    setEditFiber(String(r(editingEntry.fiberG)));
  };

  const handleSaveEditedEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry?.id) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const mult = Math.max(0.05, Math.min(50, Number(editScale) || 1));
      const r = (n: number) => Math.round((n || 0) * mult * 10) / 10;
      const nextGrams = Math.round((editingEntry.servingGrams || 0) * mult);
      const nextLabel =
        Math.abs(mult - 1) < 0.01
          ? editingEntry.servingLabel
          : nextGrams > 0
          ? `${Math.round(mult * 100) / 100}× (${nextGrams}g)`
          : `${Math.round(mult * 100) / 100}× ${editingEntry.servingLabel}`;
      await onUpdateFood(editingEntry.id, {
        mealType: editMealType,
        servingLabel: nextLabel.slice(0, 80),
        servingGrams: nextGrams,
        servings: Math.max(0.01, Math.min(100, Math.round((editingEntry.servings || 1) * mult * 100) / 100)),
        calories: Math.max(0, Math.round(Number(editCalories) || 0)),
        proteinG: Math.max(0, Number(editProtein) || 0),
        carbsG: Math.max(0, Number(editCarbs) || 0),
        fatG: Math.max(0, Number(editFat) || 0),
        fiberG: Math.max(0, Number(editFiber) || 0),
        sugarG: r(editingEntry.sugarG),
        saturatedFatG: r(editingEntry.saturatedFatG),
        cholesterolMg: r(editingEntry.cholesterolMg),
        micros: scaleMicros(editingEntry.micros, mult, 2),
      });
      setEditingEntry(null);
    } catch (err: any) {
      setEditError(err?.message || 'Could not save changes. Please try again.');
    } finally {
      setEditSaving(false);
    }
  };

  const applyQuickUsdaMatch = (itemId: string) => {
    setQuickResults((prev) =>
      prev.map((it) => {
        if (it.id !== itemId || !it.usdaMatch) return it;
        const m = it.usdaMatch;
        return {
          ...it,
          calories: m.calories,
          proteinG: m.proteinG,
          carbsG: m.carbsG,
          fatG: m.fatG,
          fiberG: m.fiberG,
          sugarG: m.sugarG,
          saturatedFatG: m.saturatedFatG,
          cholesterolMg: m.cholesterolMg,
          micros: { ...m.micros },
          verifiedBy: `USDA ${m.dataType} Calibrated`,
          confidence: 'high' as const,
        };
      })
    );
  };

  const quickTotals = useMemo(() => {
    return quickResults.reduce(
      (acc, it) => {
        const m = quickMultipliers[it.id] ?? 1;
        return {
          calories: acc.calories + Math.round((it.calories || 0) * m),
          proteinG: acc.proteinG + (it.proteinG || 0) * m,
          carbsG: acc.carbsG + (it.carbsG || 0) * m,
          fatG: acc.fatG + (it.fatG || 0) * m,
        };
      },
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );
  }, [quickResults, quickMultipliers]);

  const handleQuickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQuickError(null);
    try {
      const { dataUrl, mimeType } = await compressImageForAi(file, 1280, 0.82);
      if (dataUrl.length > 8_500_000) {
        setQuickError('Photo is still too large. Please try a smaller image.');
        return;
      }
      setQuickPhotoDataUrl(dataUrl);
      setQuickPhotoMime(mimeType);
    } catch (err: any) {
      setQuickError(err?.message || 'Could not process that photo.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const runQuickAnalyze = async (overrideText?: string) => {
    const textToSend = (overrideText ?? quickText).trim();
    if (overrideText !== undefined) {
      setQuickText(overrideText);
      setQuickPhotoDataUrl(null);
    }
    if (!overrideText && quickMode === 'label' && !quickPhotoDataUrl) {
      setQuickError('Snap or upload a Nutrition Facts label photo to use Label mode.');
      return;
    }
    if (!textToSend && !quickPhotoDataUrl) {
      setQuickError('Describe a meal or snap a food photo to track it.');
      return;
    }
    setQuickError(null);
    setQuickLoading(true);
    setQuickNote(null);
    try {
      const res = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSend,
          imageBase64: overrideText ? undefined : quickPhotoDataUrl || undefined,
          mimeType: quickPhotoMime,
          unitSystem: unit,
          mode: overrideText ? 'niche' : quickMode,
          useWebSearch: overrideText ? true : quickWebVerify,
        }),
      });
      const data = await parseApiJson(res, 'AI meal analysis failed.');
      const items: NormalizedFoodResult[] = data.items || [];
      if (items.length === 0) {
        throw new Error('No foods detected. Try describing portions more specifically.');
      }
      setQuickResults(items);
      const nextMult: Record<string, number> = {};
      items.forEach((it) => {
        nextMult[it.id] = 1;
      });
      setQuickMultipliers(nextMult);
      setQuickExpandedIds({});
      setQuickNote(data.confidenceNote || null);
      setQuickVerifiedBy(data.verifiedBy || null);
      setQuickSources(Array.isArray(data.sources) ? data.sources : []);
      setQuickRefine('');
    } catch (err: any) {
      setQuickError(err?.message || 'Could not analyze that meal.');
    } finally {
      setQuickLoading(false);
    }
  };

  const handleQuickRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = quickRefine.trim();
    if (!ref || quickResults.length === 0) return;
    setQuickError(null);
    setQuickRefining(true);
    try {
      const res = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refinement: ref,
          mode: quickMode,
          useWebSearch: quickWebVerify,
          previousItems: quickResults.map((it) => {
            const m = quickMultipliers[it.id] ?? 1;
            return {
              name: it.name,
              brand: it.brand || undefined,
              servingLabel: m === 1 ? it.servingLabel : `${m}× ${it.servingLabel}`,
              servingGrams: Math.round((it.servingGrams || 0) * m),
              calories: Math.round((it.calories || 0) * m),
              proteinG: Math.round((it.proteinG || 0) * m * 10) / 10,
              carbsG: Math.round((it.carbsG || 0) * m * 10) / 10,
              fatG: Math.round((it.fatG || 0) * m * 10) / 10,
              fiberG: Math.round((it.fiberG || 0) * m * 10) / 10,
              sugarG: Math.round((it.sugarG || 0) * m * 10) / 10,
              saturatedFatG: Math.round((it.saturatedFatG || 0) * m * 10) / 10,
              cholesterolMg: Math.round((it.cholesterolMg || 0) * m * 10) / 10,
            };
          }),
          unitSystem: unit,
        }),
      });
      const data = await parseApiJson(res, 'Could not refine meal.');
      const items: NormalizedFoodResult[] = data.items || [];
      setQuickResults(items);
      const nextMult: Record<string, number> = {};
      items.forEach((it) => {
        nextMult[it.id] = 1;
      });
      setQuickMultipliers(nextMult);
      setQuickNote(data.confidenceNote || null);
      if (data.verifiedBy) setQuickVerifiedBy(data.verifiedBy);
      if (Array.isArray(data.sources) && data.sources.length > 0) setQuickSources(data.sources);
      setQuickRefine('');
    } catch (err: any) {
      setQuickError(err?.message || 'Could not refine meal.');
    } finally {
      setQuickRefining(false);
    }
  };

  const handleQuickLogAll = async () => {
    if (quickResults.length === 0) return;
    setQuickLogging(true);
    setQuickError(null);
    try {
      const r = (n: number, mult: number) => Math.round((n || 0) * mult * 10) / 10;
      const entries: Array<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> =
        quickResults.map((item) => {
          const mult = quickMultipliers[item.id] ?? 1;
          return {
            date: selectedDate,
            mealType: quickMeal,
            source: item.source,
            name: item.name,
            brand: item.brand || '',
            servingLabel: mult === 1 ? item.servingLabel : `${mult}× ${item.servingLabel}`,
            servingGrams: Math.round((item.servingGrams || 0) * mult),
            servings: mult,
            barcode: item.barcode || '',
            calories: Math.round((item.calories || 0) * mult),
            proteinG: r(item.proteinG, mult),
            carbsG: r(item.carbsG, mult),
            fatG: r(item.fatG, mult),
            fiberG: r(item.fiberG, mult),
            sugarG: r(item.sugarG, mult),
            saturatedFatG: r(item.saturatedFatG, mult),
            cholesterolMg: r(item.cholesterolMg, mult),
            micros: scaleMicros(item.micros, mult, 2),
          };
        });
      await onQuickLogFoods(entries);
      setQuickText('');
      setQuickPhotoDataUrl(null);
      setQuickResults([]);
      setQuickNote(null);
      setQuickVerifiedBy(null);
      setQuickSources([]);
      setQuickExpandedIds({});
      setQuickRefine('');
    } catch (err: any) {
      setQuickError(err?.message || 'Failed to log meal.');
    } finally {
      setQuickLogging(false);
    }
  };

  const handleFetchCoach = async () => {
    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await fetch('/api/ai/daily-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caloriesConsumed: totals.calories,
          caloriesTarget: Math.max(1, profile.targets.calories),
          caloriesBurnedSteps: dailyLog.caloriesBurnedSteps,
          proteinG: totals.proteinG,
          proteinTargetG: Math.max(1, profile.targets.proteinG),
          carbsG: totals.carbsG,
          carbsTargetG: Math.max(1, profile.targets.carbsG),
          fatG: totals.fatG,
          fatTargetG: Math.max(1, profile.targets.fatG),
          fiberG: totals.fiberG,
          fiberTargetG: Math.max(1, profile.targets.fiberG),
          waterMl: dailyLog.waterMl,
          waterTargetMl: Math.max(1, profile.targets.waterMl),
          steps: dailyLog.steps,
          stepsTarget: Math.max(1, profile.targets.steps),
          primaryGoal: profile.biometrics.primaryGoal || 'fat_loss',
          dietStyle: profile.biometrics.dietStyle || 'balanced',
          unitSystem: unit,
          recentMeals: foodEntries.slice(-12).map((f) => f.name),
        }),
      });
      const data = await parseApiJson(res, 'Could not load AI nutrition insights.');
      setCoachData(data);
    } catch (err: any) {
      setCoachError(err?.message || 'Could not reach AI coach.');
    } finally {
      setCoachLoading(false);
    }
  };

  const netRemaining =
    profile.targets.calories - totals.calories + dailyLog.caloriesBurnedSteps;
  const calPct = Math.min(
    100,
    Math.round((totals.calories / Math.max(1, profile.targets.calories)) * 100)
  );
  const waterPct = Math.min(
    100,
    Math.round((dailyLog.waterMl / Math.max(1, profile.targets.waterMl)) * 100)
  );
  const stepPct = Math.min(
    100,
    Math.round((dailyLog.steps / Math.max(1, profile.targets.steps)) * 100)
  );
  const dist = stepsToDistance(dailyLog.steps, profile.biometrics.heightCm, unit);

  const shiftDay = (delta: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    onChangeDate(iso);
  };

  const quests = [
    {
      label: 'Log within calorie goal',
      done: dailyLog.goalRewardsClaimed.calories,
      reward: '+40 coins',
    },
    {
      label: `Hit ${profile.targets.proteinG}g protein target`,
      done: dailyLog.goalRewardsClaimed.protein,
      reward: '+35 coins',
    },
    {
      label: `Drink ${formatWater(profile.targets.waterMl, unit)}`,
      done: dailyLog.goalRewardsClaimed.water,
      reward: '+30 coins',
    },
    {
      label: `Walk ${profile.targets.steps.toLocaleString()} steps`,
      done: dailyLog.goalRewardsClaimed.steps,
      reward: '+45 coins',
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Date Switcher & Quick Header */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F1F5F3]">
            Daily Nutrition & Quest
          </h1>
          <p className="text-sm text-[#9BB0A5]">
            {char.name} · Lvl {xpInfo.level}/{MAX_CHARACTER_LEVEL} ({xpInfo.tierLabel}) · {profile.streakDays}-day streak
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-sky-200/[0.09] bg-[#0E151E] p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => shiftDay(-1)}
            aria-label="Previous day"
            className="rounded-lg p-1.5 text-[#9BB0A5] hover:bg-white/[0.06] hover:text-[#F1F5F3]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[110px] text-center text-xs font-medium text-[#F1F5F3]">
            {formatReadableDate(selectedDate)}
          </span>
          <button
            type="button"
            onClick={() => shiftDay(1)}
            aria-label="Next day"
            className="rounded-lg p-1.5 text-[#9BB0A5] hover:bg-white/[0.06] hover:text-[#F1F5F3]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Top Row: Unified Calories, Macros & Micronutrients Hub + Character Companion Card */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 items-stretch">
        {/* Unified Nutrition Hub (Calories + Macros + Micronutrients together) */}
        <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-sky-300/[0.16] bg-gradient-to-br from-[#0D1620] via-[#0F1722] to-[#111827] p-4 sm:p-6 space-y-5 shadow-[0_8px_30px_rgba(0,0,0,0.3)]">
          {/* Calories Hero Header */}
          <div className="flex flex-col gap-4 sm:gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#9BB0A5]">
                <span className="h-2 w-2 rounded-full bg-[#2EE58B]" />
                <span>Calories Remaining</span>
                <span className="text-[#4B5D54]">·</span>
                <span className="text-sky-300/90">Daily Nutrition Hub</span>
              </div>
              <div
                className={`mt-1 font-mono text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight ${
                  netRemaining < 0 ? 'text-rose-400' : 'text-[#2EE58B]'
                }`}
              >
                {netRemaining.toLocaleString()}{' '}
                <span className="text-base font-normal text-[#9BB0A5]">kcal</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#9BB0A5]">
                <span>Goal <strong className="text-[#F1F5F3] font-medium">{profile.targets.calories.toLocaleString()}</strong></span>
                <span aria-hidden="true" className="text-[#4B5D54]">−</span>
                <span>Food <strong className="text-sky-300 font-medium">{totals.calories.toLocaleString()}</strong></span>
                <span aria-hidden="true" className="text-[#4B5D54]">+</span>
                <span className="text-amber-300">Steps {dailyLog.caloriesBurnedSteps}</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap">
              <button
                type="button"
                onClick={() => onOpenLogger('lunch', 'ai')}
                className="flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-[#2EE58B] to-[#14B8A6] px-2 py-2.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#06130E] hover:brightness-110 transition-all whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                AI Log
              </button>
              <button
                type="button"
                onClick={() => onOpenLogger('lunch', 'barcode')}
                className="flex items-center justify-center gap-1 rounded-lg border border-sky-400/25 bg-sky-500/10 px-2 py-2.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
              >
                <ScanBarcode className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                Barcode
              </button>
              <button
                type="button"
                onClick={() => onOpenLogger('lunch', 'usda')}
                className="flex items-center justify-center gap-1 rounded-lg border border-violet-400/25 bg-violet-500/10 px-2 py-2.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium text-violet-200 hover:bg-violet-500/20 whitespace-nowrap"
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                USDA
              </button>
              <button
                type="button"
                onClick={() => setShowGoalScales(true)}
                className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-2.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                Goals
              </button>
            </div>
          </div>

          {/* Calorie progress bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#6E8277]">
              <span>Daily Energy Progress</span>
              <span className={totals.calories > profile.targets.calories ? 'text-rose-400' : 'text-[#2EE58B]'}>
                {calPct}% of goal
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090E16]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  totals.calories > profile.targets.calories
                    ? 'bg-gradient-to-r from-rose-500 to-orange-400'
                    : 'bg-gradient-to-r from-[#2EE58B] via-[#14B8A6] to-[#38BDF8]'
                }`}
                style={{ width: `${calPct}%` }}
              />
            </div>
          </div>

          {/* Primary Macros Grid (4 colorful tinted cards) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9BB0A5]">
                Macronutrients
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-[#6E8277]">
                4-4-9 est:{' '}
                <strong className="font-medium text-[#2EE58B]">
                  {computeAtwaterCalories(
                    totals.proteinG,
                    totals.carbsG,
                    totals.fatG,
                    totals.fiberG
                  ).toLocaleString()}{' '}
                  kcal
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                {
                  label: 'Protein',
                  value: totals.proteinG,
                  target: profile.targets.proteinG,
                  color: '#2EE58B',
                  cardCls: 'border-[#2EE58B]/20 bg-[#2EE58B]/[0.06]',
                  textCls: 'text-[#2EE58B]',
                },
                {
                  label: 'Carbs',
                  value: totals.carbsG,
                  target: profile.targets.carbsG,
                  color: '#38BDF8',
                  cardCls: 'border-sky-400/20 bg-sky-500/[0.06]',
                  textCls: 'text-sky-300',
                },
                {
                  label: 'Fat',
                  value: totals.fatG,
                  target: profile.targets.fatG,
                  color: '#F5A623',
                  cardCls: 'border-amber-400/20 bg-amber-500/[0.06]',
                  textCls: 'text-amber-300',
                },
                {
                  label: 'Fiber',
                  value: totals.fiberG,
                  target: profile.targets.fiberG,
                  color: '#A78BFA',
                  cardCls: 'border-violet-400/20 bg-violet-500/[0.06]',
                  textCls: 'text-violet-300',
                },
              ].map((m) => {
                const pct = Math.min(100, Math.round((m.value / Math.max(1, m.target)) * 100));
                return (
                  <div key={m.label} className={`rounded-xl border p-2.5 sm:p-3 space-y-2 ${m.cardCls}`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${m.textCls}`}>{m.label}</span>
                      <span className="font-mono text-[10px] tabular-nums text-[#9BB0A5]">{pct}%</span>
                    </div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#F1F5F3]">
                      {Math.round(m.value)}
                      <span className="text-[11px] font-normal text-[#6E8277]">/{m.target}g</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#090E16]/90">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Secondary Macro Strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-sky-200/[0.08] bg-[#090E16]/70 px-3 py-2 font-mono text-[11px] tabular-nums text-[#9BB0A5]">
              <span>
                Net Carbs{' '}
                <strong className="font-medium text-sky-200">
                  {Math.max(0, Math.round(totals.carbsG - totals.fiberG))}g
                </strong>
              </span>
              <span>
                Sugar{' '}
                <strong className="font-medium text-pink-200">
                  {Math.round(totals.sugarG || 0)}g
                </strong>
              </span>
              <span>
                Sat Fat{' '}
                <strong className="font-medium text-amber-200">
                  {Math.round(totals.saturatedFatG || 0)}g
                </strong>
              </span>
              <span>
                Chol.{' '}
                <strong className="font-medium text-violet-200">
                  {Math.round(totals.cholesterolMg || 0)}mg
                </strong>
              </span>
            </div>
          </div>

          {/* Integrated Micronutrients Section (24 Vitamins, Minerals & Essential Fats) */}
          {(() => {
            const fallbackTargets = calculateTargets(profile.biometrics);
            const getTarget = (key: keyof Micronutrients) =>
              Number(profile.targets[key]) > 0 ? Number(profile.targets[key]) : fallbackTargets[key] || 1;
            const goalMicros = MICRONUTRIENT_META.filter((m) => !m.limitBased);
            const metHalfCount = goalMicros.filter(
              (m) => (totals.micros[m.key] || 0) >= getTarget(m.key) * 0.5
            ).length;
            return (
              <div className="space-y-3 border-t border-white/[0.08] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9BB0A5]">
                      Micronutrients · {MICRONUTRIENT_META.length} Tracked
                    </h2>
                    <p className="text-[11px] text-[#6E8277]">Tap any nutrient to inspect today&apos;s top food sources</p>
                  </div>
                  <span className="rounded-lg border border-teal-400/30 bg-teal-500/12 px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums text-teal-300 shrink-0">
                    {metHalfCount}/{goalMicros.length} ≥50% DV
                  </span>
                </div>

                {(['vitamin', 'mineral', 'fat'] as const).map((group) => {
                  const items = MICRONUTRIENT_META.filter((m) => MICRO_STYLE[m.key].group === group);
                  const groupTitle =
                    group === 'vitamin'
                      ? `Vitamins (${items.length})`
                      : group === 'mineral'
                      ? `Minerals & Choline (${items.length})`
                      : 'Essential Fats';
                  const groupColor =
                    group === 'vitamin'
                      ? 'text-amber-300/85'
                      : group === 'mineral'
                      ? 'text-sky-300/85'
                      : 'text-emerald-300/85';
                  return (
                    <div key={group} className="space-y-1.5">
                      <div className={`text-[10px] font-semibold uppercase tracking-wider ${groupColor}`}>
                        {groupTitle}
                      </div>
                      <div
                        className={
                          group === 'fat'
                            ? 'grid grid-cols-1 sm:grid-cols-2 gap-2'
                            : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2'
                        }
                      >
                        {items.map((m) => {
                          const val = totals.micros[m.key] || 0;
                          const target = getTarget(m.key);
                          const pct = Math.min(100, Math.round((val / target) * 100));
                          const rawPct = Math.round((val / target) * 100);
                          const overLimit = m.limitBased && val > target;
                          const isSelected = selectedMicroKey === m.key;
                          const accentColor = overLimit ? '#FB7185' : MICRO_STYLE[m.key].color;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => setSelectedMicroKey((prev) => (prev === m.key ? null : m.key))}
                              className={`rounded-lg border px-2.5 py-2 text-left space-y-1.5 transition-all ${
                                isSelected
                                  ? 'border-sky-300/30 bg-sky-400/[0.08]'
                                  : 'border-sky-200/[0.08] bg-[#0A1019]/75 hover:border-sky-200/[0.18]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 text-[11px]">
                                <span
                                  className="truncate font-medium"
                                  style={{ color: isSelected || overLimit ? accentColor : '#CBD5E1' }}
                                >
                                  {group === 'fat' ? 'Omega-3 (ALA + EPA + DHA)' : m.label}
                                </span>
                                <span
                                  className="font-mono text-[10px] tabular-nums shrink-0"
                                  style={{ color: overLimit ? '#FB7185' : '#9BB0A5' }}
                                >
                                  {rawPct}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%`, backgroundColor: accentColor }}
                                />
                              </div>
                              <div className="font-mono text-[10px] tabular-nums text-[#6E8277] truncate">
                                <span className="text-[#E2E8F0]">{val.toLocaleString()}</span> / {target.toLocaleString()} {m.unit}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

            {/* Inline Food Source Contributors Drawer when a micronutrient is tapped */}
            {selectedMicroKey && (() => {
              const meta = MICRONUTRIENT_META.find((x) => x.key === selectedMicroKey);
              if (!meta) return null;
              const contributors = foodEntries
                .filter((f) => (f.micros?.[meta.key] || 0) > 0)
                .sort((a, b) => (b.micros?.[meta.key] || 0) - (a.micros?.[meta.key] || 0))
                .slice(0, 5);
              return (
                <div className="rounded-xl border border-sky-200/[0.12] bg-[#090E16]/90 px-3 py-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold" style={{ color: MICRO_STYLE[meta.key].color }}>
                      Top {meta.label} Sources Today
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedMicroKey(null)}
                      aria-label="Close nutrient sources"
                      className="rounded p-0.5 text-[#6E8277] hover:text-[#F1F5F3]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {contributors.length > 0 ? (
                    contributors.map((c) => (
                      <div key={`${meta.key}-${c.id}`} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-[#CBD5E1]">{c.name}</span>
                        <span className="font-mono tabular-nums text-[#F1F5F3] shrink-0">
                          {c.micros?.[meta.key] || 0} {meta.unit}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-[#6E8277]">No logged foods contribute {meta.label} yet today.</div>
                  )}
                </div>
              );
            })()}
              </div>
            );
          })()}
        </div>

        {/* Character Companion & Daily Quests */}
        <div
          className="lg:col-span-4 flex flex-col justify-between rounded-2xl border bg-[#0E1520] p-4 sm:p-5 shadow-[0_8px_30px_rgba(0,0,0,0.3)]"
          style={{
            borderColor: `${char.primaryColor}33`,
            backgroundImage: `radial-gradient(circle at 22% 18%, ${char.primaryColor}16 0%, transparent 55%), radial-gradient(circle at 88% 92%, ${char.accentColor}12 0%, transparent 50%)`,
          }}
        >
          <div className="flex flex-col items-center text-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="shrink-0 transition-transform hover:scale-105"
              aria-label="View profile and avatar showcase"
            >
              <CharacterAvatar
                characterId={profile.characterId}
                level={xpInfo.level}
                equipped={profile.equipped}
                size={168}
                showBackdrop
                className="!h-[148px] !w-[148px] sm:!h-[172px] sm:!w-[172px]"
              />
            </button>
            <div className="w-full space-y-2">
              <div className="flex items-center justify-center gap-2.5">
                <h2 className="truncate text-lg font-semibold text-[#F1F5F3]">{char.name}</h2>
                <span className="flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/12 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-amber-300 shrink-0">
                  <Coins className="h-3 w-3 text-amber-400" />
                  {profile.coins.toLocaleString()}
                </span>
              </div>
              <div className="text-xs font-medium text-[#9BB0A5]">
                Lvl {xpInfo.level}/{MAX_CHARACTER_LEVEL} ·{' '}
                <span style={{ color: char.accentColor }}>{xpInfo.tierLabel}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#090E16]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${xpInfo.percent}%`,
                    background: `linear-gradient(90deg, ${char.primaryColor}, ${char.accentColor})`,
                  }}
                />
              </div>
              <div className="font-mono text-[11px] tabular-nums text-[#6E8277]">
                {xpInfo.isMaxLevel
                  ? 'Max Level · Legend Form'
                  : `${xpInfo.currentLevelXp.toLocaleString()}/${xpInfo.nextLevelXp.toLocaleString()} XP · Next form Lvl ${xpInfo.nextMilestoneLevel}`}
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-sky-200/[0.08] pt-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-300/90">Daily Quests</div>
              <span className="font-mono text-[10px] tabular-nums text-[#6E8277]">
                {quests.filter((q) => q.done).length}/{quests.length} done
              </span>
            </div>
            {quests.map((q) => (
              <div
                key={q.label}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                  q.done
                    ? 'border-[#2EE58B]/25 bg-[#2EE58B]/[0.07]'
                    : 'border-sky-200/[0.07] bg-[#090E16]/65'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {q.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2EE58B]" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-[#4B5D54]" />
                  )}
                  <span className={`truncate ${q.done ? 'text-[#9BB0A5] line-through' : 'text-[#F1F5F3]'}`}>
                    {q.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-amber-300 shrink-0">{q.reward}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Spacious Full-Width AI Calorie Scanner & Food Database Hub */}
      <div className="rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#0D1724] via-[#0F1926] to-[#111D2C] p-4 sm:p-6 space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.28)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2EE58B]/25 to-sky-500/25 text-sky-200 border border-sky-400/30">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#F1F5F3] leading-tight">
                AI Calorie Scanner
              </h2>
              <p className="text-xs text-[#8DA2B8]">
                Describe any meal, snap a photo or label, or launch the full food database & barcode scanner
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setQuickWebVerify((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                quickWebVerify
                  ? 'border-[#2EE58B]/40 bg-[#2EE58B]/15 text-[#2EE58B]'
                  : 'border-sky-200/[0.12] bg-[#090E16] text-[#8DA2B8] hover:text-[#F1F5F3]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Web Verify
            </button>
            <button
              type="button"
              onClick={() => setQuickMode((m) => (m === 'label' ? 'meal' : 'label'))}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                quickMode === 'label'
                  ? 'border-[#F5A623]/40 bg-[#F5A623]/15 text-[#F5A623]'
                  : 'border-sky-200/[0.12] bg-[#090E16] text-[#8DA2B8] hover:text-[#F1F5F3]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Label Mode
            </button>
            <select
              value={quickMeal}
              onChange={(e) => setQuickMeal(e.target.value as MealType)}
              aria-label="Meal slot"
              className="rounded-lg border border-sky-200/[0.14] bg-[#090E16] px-3 py-1.5 text-xs font-medium text-[#F1F5F3]"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runQuickAnalyze();
          }}
          className="space-y-3"
        >
          <input
            ref={quickFileRef}
            type="file"
            accept="image/*"
            onChange={handleQuickPhoto}
            className="hidden"
          />
          <textarea
            rows={3}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                runQuickAnalyze();
              }
            }}
            placeholder={
              quickMode === 'label'
                ? 'Snap or upload a Nutrition Facts label to extract exact calories, macros & micronutrients…'
                : 'Type any dish, brand, or niche food… e.g. "2 cups Jollof rice with fried plantain and grilled chicken" or "12 oz 2% ultrafiltered milk"'
            }
            className="w-full min-h-[86px] sm:min-h-[104px] rounded-xl border border-sky-200/[0.14] bg-[#090E16] px-4 py-3 text-sm sm:text-base leading-relaxed text-[#F1F5F3] placeholder:text-[#667B91] focus:border-sky-400 focus:outline-none resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => quickFileRef.current?.click()}
                className="flex items-center gap-2 rounded-xl border border-sky-200/[0.14] bg-[#141D29] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#CBD5E1] hover:border-sky-400/40 hover:text-sky-200 transition-colors"
              >
                <Camera className="h-4 w-4 text-sky-400" />
                Photo / Label
              </button>
              <button
                type="button"
                onClick={() => onOpenLogger(quickMeal, 'usda')}
                className="flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/12 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-violet-200 hover:bg-violet-500/20 transition-colors"
              >
                <Search className="h-4 w-4 text-violet-400" />
                Search Database
              </button>
              <button
                type="button"
                onClick={() => onOpenLogger(quickMeal, 'barcode')}
                className="flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/12 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-sky-200 hover:bg-sky-500/20 transition-colors"
              >
                <ScanBarcode className="h-4 w-4 text-sky-400" />
                Scan Barcode
              </button>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onOpenLogger(quickMeal, 'ai')}
                className="flex-1 sm:flex-none rounded-xl border border-sky-200/[0.12] bg-[#090E16] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#9BB0C5] hover:border-sky-300/35 hover:text-[#F1F5F3]"
              >
                Expand Scanner
              </button>
              <button
                type="submit"
                disabled={quickLoading}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2EE58B] to-[#38BDF8] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#06130E] hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0 transition-all"
              >
                {quickLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {quickLoading ? 'Analyzing…' : 'Analyze & Track'}
              </button>
            </div>
          </div>
        </form>

        {quickPhotoDataUrl && (
          <div className="flex items-center gap-3 rounded-xl border border-sky-200/[0.1] bg-[#090E16] p-2.5">
            <img
              src={quickPhotoDataUrl}
              alt="Meal photo ready to analyze"
              className="h-14 w-14 rounded-lg object-cover shrink-0"
            />
            <span className="text-xs sm:text-sm text-[#9BB0C5] truncate flex-1">
              Photo attached — tap Analyze & Track to estimate calories, macros & micronutrients
            </span>
            <button
              type="button"
              onClick={() => setQuickPhotoDataUrl(null)}
              aria-label="Remove attached photo"
              className="rounded-md p-1.5 text-[#6E8299] hover:text-rose-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {quickError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {quickError}
          </div>
        )}

          {quickResults.length > 0 && (
            <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
                    <span className="font-semibold text-[#2EE58B]">
                      {quickTotals.calories} kcal
                    </span>
                    <span className="text-[#F1F5F3]">P {Math.round(quickTotals.proteinG)}g</span>
                    <span className="text-[#9BB0A5]">C {Math.round(quickTotals.carbsG)}g</span>
                    <span className="text-[#9BB0A5]">F {Math.round(quickTotals.fatG)}g</span>
                  </div>
                  {quickNote && (
                    <div className="mt-0.5 text-[11px] text-[#6E8277] line-clamp-2">{quickNote}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickResults([]);
                      setQuickNote(null);
                      setQuickVerifiedBy(null);
                      setQuickSources([]);
                      setQuickExpandedIds({});
                    }}
                    className="rounded-lg px-2 py-1.5 text-xs text-[#6E8277] hover:text-[#F1F5F3]"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={quickLogging}
                    onClick={handleQuickLogAll}
                    className="flex items-center gap-1 rounded-lg bg-[#F5A623] px-3 py-1.5 text-xs font-semibold text-[#170F02] hover:bg-[#E0951A] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {quickLogging ? 'Logging…' : 'Log All'}
                  </button>
                </div>
              </div>

              {(quickVerifiedBy || quickSources.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {quickVerifiedBy && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#2EE58B]/30 bg-[#2EE58B]/10 px-1.5 py-0.5 font-medium text-[#2EE58B]">
                      <Globe className="h-2.5 w-2.5" />
                      {quickVerifiedBy}
                    </span>
                  )}
                  {quickSources.slice(0, 3).map((src, i) => (
                    <a
                      key={`${src.url}-${i}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-[160px] items-center gap-1 rounded border border-white/[0.1] bg-[#090E16] px-1.5 py-0.5 text-[#9BB0A5] hover:border-[#2EE58B]/40 hover:text-[#F1F5F3]"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                {quickResults.map((item) => {
                  const mult = quickMultipliers[item.id] ?? 1;
                  const expanded = Boolean(quickExpandedIds[item.id]);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-white/[0.06] bg-[#090E16] px-3 py-2 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium text-[#F1F5F3]">{item.name}</div>
                          <div className="font-mono text-[11px] tabular-nums text-[#6E8277]">
                            {item.servingLabel} ·{' '}
                            <span className="text-[#2EE58B]">{Math.round(item.calories * mult)} kcal</span>{' '}
                            · P{Math.round(item.proteinG * mult)} C{Math.round(item.carbsG * mult)} F{Math.round(item.fatG * mult)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {[0.5, 1, 1.5, 2].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setQuickMultipliers((prev) => ({ ...prev, [item.id]: preset }))
                              }
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                                Math.abs(mult - preset) < 0.01
                                  ? 'bg-[#2EE58B]/20 text-[#2EE58B] border border-[#2EE58B]/40'
                                  : 'bg-[#121B27] text-[#6E8277] border border-white/[0.08] hover:text-[#F1F5F3]'
                              }`}
                            >
                              {preset}×
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setQuickExpandedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            aria-label={expanded ? 'Hide micronutrients' : 'Show micronutrients'}
                            className="flex items-center gap-0.5 rounded border border-white/[0.08] bg-[#121B27] px-1.5 py-0.5 text-[10px] text-[#9BB0A5] hover:text-[#F1F5F3]"
                          >
                            Micros
                            {expanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {item.usdaMatch && !(item.verifiedBy || '').includes('Calibrated') && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2EE58B]/20 bg-[#2EE58B]/[0.05] px-2 py-1 text-[10px]">
                          <span className="min-w-0 truncate text-[#9BB0A5]">
                            <strong className="text-[#2EE58B]">USDA {item.usdaMatch.dataType}:</strong>{' '}
                            {Math.round(item.usdaMatch.calories * mult)} kcal · P{Math.round(item.usdaMatch.proteinG * mult)} C{Math.round(item.usdaMatch.carbsG * mult)} F{Math.round(item.usdaMatch.fatG * mult)}
                          </span>
                          <button
                            type="button"
                            onClick={() => applyQuickUsdaMatch(item.id)}
                            className="shrink-0 rounded bg-[#2EE58B]/15 px-1.5 py-0.5 font-semibold text-[#2EE58B] hover:bg-[#2EE58B]/25"
                          >
                            Use USDA
                          </button>
                        </div>
                      )}

                      {expanded && (
                        <div className="border-t border-white/[0.06] pt-2 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums">
                          <div className="flex justify-between">
                            <span className="text-[#6E8277]">Sugar</span>
                            <span className="text-[#9BB0A5]">{Math.round((item.sugarG || 0) * mult * 10) / 10}g</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#6E8277]">Sat Fat</span>
                            <span className="text-[#9BB0A5]">{Math.round((item.saturatedFatG || 0) * mult * 10) / 10}g</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#6E8277]">Chol.</span>
                            <span className="text-[#9BB0A5]">{Math.round((item.cholesterolMg || 0) * mult)}mg</span>
                          </div>
                          {MICRONUTRIENT_META.map((m) => (
                            <div key={m.key} className="flex justify-between">
                              <span className="text-[#6E8277] truncate mr-1">{m.label}</span>
                              <span className="text-[#F1F5F3] shrink-0">
                                {Math.round(((item.micros?.[m.key] || 0) * mult) * 100) / 100}
                                {m.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleQuickRefine} className="flex gap-2">
                <input
                  type="text"
                  value={quickRefine}
                  onChange={(e) => setQuickRefine(e.target.value)}
                  placeholder="Refine with AI (e.g. half portion, no cheese)"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-[#090E16] px-2.5 py-1.5 text-xs text-[#F1F5F3] placeholder:text-[#6E8277] focus:border-[#2EE58B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={quickRefining || !quickRefine.trim()}
                  className="flex items-center gap-1 rounded-lg border border-[#2EE58B]/35 bg-[#2EE58B]/10 px-2.5 py-1.5 text-xs font-medium text-[#2EE58B] hover:bg-[#2EE58B]/20 disabled:opacity-50 whitespace-nowrap"
                >
                  {quickRefining ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  Refine
                </button>
              </form>
            </div>
          )}
      </div>

      {/* AI Daily Nutrition Coach & Quick Hydration / Steps Row */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12 items-stretch">
        {/* AI Daily Nutrition Coach */}
        <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-amber-400/25 bg-gradient-to-br from-[#14161E] to-[#0E1520] p-3.5 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
              <h2 className="text-sm font-semibold text-[#F1F5F3] truncate">AI Nutrition Coach</h2>
            </div>
            <button
              type="button"
              disabled={coachLoading}
              onClick={handleFetchCoach}
              className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#141E2C] px-2.5 py-1 text-xs font-medium text-[#F1F5F3] hover:border-[#F5A623]/40 hover:text-[#F5A623] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {coachLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              {coachData ? 'Refresh' : 'Analyze Today'}
            </button>
          </div>

          {coachError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {coachError}
            </div>
          )}

          {coachData ? (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs leading-relaxed text-[#F1F5F3]">{coachData.summary}</p>
                <span className="shrink-0 rounded-md bg-[#2EE58B]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2EE58B]">
                  {coachData.statusLabel}
                </span>
              </div>
              {coachData.pacingTip && (
                <div className="rounded-lg bg-[#090E16] px-3 py-2 text-[11px] text-[#9BB0A5]">
                  {coachData.pacingTip}
                </div>
              )}
              {coachData.suggestions?.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#6E8277]">Tap to track a smart suggestion</div>
                  {coachData.suggestions.map((sug, i) => (
                    <button
                      key={`${sug.title}-${i}`}
                      type="button"
                      disabled={quickLoading}
                      onClick={() => runQuickAnalyze(sug.mealPrompt)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#090E16] px-3 py-2 text-left hover:border-[#2EE58B]/40 disabled:opacity-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-[#F1F5F3]">{sug.title}</div>
                        <div className="truncate text-[10px] text-[#6E8277]">{sug.reason}</div>
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-[#2EE58B] shrink-0 text-right">
                        {sug.estCalories} kcal · P{sug.estProteinG}g
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs leading-relaxed text-[#6E8277]">
              Get live feedback on today&apos;s calories, protein, fiber, hydration, and steps—plus 3 tailored meal ideas you can log in one tap.
            </div>
          )}
        </div>

        {/* Water & Steps Compact Column */}
        <div className="lg:col-span-6 grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-sky-400/25 bg-gradient-to-r from-sky-500/[0.1] to-[#0E1622] p-3.5 sm:p-4">
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="flex items-center gap-3 text-left min-w-0"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
                <Droplets className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-sky-200/85">Water ({waterPct}%)</div>
                <div className="font-mono text-base font-semibold tabular-nums text-[#F1F5F3]">
                  {formatWater(dailyLog.waterMl, unit)}{' '}
                  <span className="text-xs font-normal text-[#6E8299]">
                    / {formatWater(profile.targets.waterMl, unit)}
                  </span>
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                onQuickWater(unit === 'imperial' ? 237 : 250, unit === 'imperial' ? '8 oz' : '250 ml')
              }
              className="shrink-0 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-medium text-sky-200 hover:bg-sky-500/25"
            >
              {unit === 'imperial' ? '+8 oz' : '+250 ml'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#2EE58B]/20 bg-gradient-to-r from-[#2EE58B]/[0.09] to-[#0E1721] p-3.5 sm:p-4">
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="flex items-center gap-3 text-left min-w-0 flex-1"
            >
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2EE58B]/20 text-[#2EE58B]">
                <Footprints className="h-5 w-5" />
                {stepStatus && (
                  <span
                    className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0E1721] ${
                      stepStatus.active && stepStatus.sensorLive
                        ? 'bg-[#2EE58B] animate-pulse'
                        : stepStatus.needsSessionGesture
                        ? 'bg-[#F5A623]'
                        : stepStatus.active
                        ? 'bg-sky-400'
                        : 'bg-[#4B5D54]'
                    }`}
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#9BEBC3]/85">
                  <span className="truncate">Steps ({stepPct}% · {dist.label})</span>
                  {stepStatus && (
                    <span className="hidden sm:inline rounded bg-[#2EE58B]/15 px-1.5 py-0.5 text-[9px] font-medium text-[#2EE58B]">
                      {stepStatus.needsSessionGesture
                        ? 'Tap to Connect'
                        : stepStatus.active
                        ? 'Always-On'
                        : 'Paused'}
                    </span>
                  )}
                </div>
                <div className="font-mono text-base font-semibold tabular-nums text-[#F1F5F3]">
                  {dailyLog.steps.toLocaleString()}{' '}
                  <span className="text-xs font-normal text-[#6E8299]">
                    / {profile.targets.steps.toLocaleString()}
                  </span>
                </div>
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-1.5">
              {stepStatus?.needsSessionGesture ? (
                <button
                  type="button"
                  onClick={() => stepStatus.onEnable()}
                  className="rounded-lg border border-[#F5A623]/40 bg-[#F5A623]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#F5A623] hover:bg-[#F5A623]/25 whitespace-nowrap"
                >
                  Arm Steps
                </button>
              ) : (
                stepStatus && (
                  <button
                    type="button"
                    onClick={() => stepStatus.onEnterPocketMode()}
                    title="Dim screen for pocket walking while keeping step tracker awake"
                    className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
                  >
                    <Lock className="h-3 w-3" />
                    Pocket
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => onQuickSteps(500)}
                className="rounded-lg border border-[#2EE58B]/35 bg-[#2EE58B]/15 px-2.5 py-1.5 font-mono text-xs font-medium text-[#2EE58B] hover:bg-[#2EE58B]/25"
              >
                +500
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Gentle Optional 2-Week Weight Check-In (inline inside feed, never a popup) */}
      {biweeklyCheck.visible && (
        <section
          aria-label="Optional biweekly weight check-in"
          className="rounded-2xl border border-sky-200/[0.12] bg-[#0D141E] p-4 sm:p-5 space-y-3"
        >
          {weightSavedNote ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2EE58B]" />
                <p className="text-xs sm:text-sm text-[#F1F5F3] truncate">{weightSavedNote}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWeightSavedNote(null);
                  setWeightSessionDismissed(true);
                }}
                aria-label="Dismiss weight check-in confirmation"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#6E8299] hover:text-[#F1F5F3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#141D29] text-sky-300">
                    <Scale className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#F1F5F3]">Optional 2-Week Weight Check</h2>
                    <p className="text-xs text-[#8DA2B8]">
                      Last check-in · {biweeklyCheck.lastLabel} · Totally optional
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWeightSessionDismissed(true)}
                  aria-label="Dismiss for now"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6E8299] hover:bg-white/[0.06] hover:text-[#F1F5F3]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveBiweeklyWeight} className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-xl border border-sky-200/[0.14] bg-[#090E16] px-3 min-h-[44px] flex-1 min-w-[140px] sm:max-w-[200px]">
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label="Current weight"
                    value={weightInput}
                    onChange={(e) => setWeightInput(sanitizeDecimalInput(e.target.value, 6))}
                    className="w-full bg-transparent font-mono text-sm tabular-nums text-[#F1F5F3] focus:outline-none"
                  />
                  <span className="font-mono text-xs text-[#6E8299] shrink-0">
                    {unit === 'imperial' ? 'lbs' : 'kg'}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={weightSaving}
                  className="min-h-[44px] rounded-xl bg-[#2EE58B] px-4 text-xs font-semibold text-[#06130E] hover:bg-[#25CC7A] disabled:opacity-50 whitespace-nowrap"
                >
                  {weightSaving ? 'Saving…' : 'Save Weight'}
                </button>
                <button
                  type="button"
                  onClick={handleSkipTwoWeeks}
                  className="min-h-[44px] rounded-xl border border-sky-200/[0.12] bg-[#090E16] px-3.5 text-xs font-medium text-[#9BB0C5] hover:border-sky-300/35 hover:text-[#F1F5F3] whitespace-nowrap"
                >
                  Skip 2 weeks
                </button>
              </form>

              {weightCheckError && (
                <p className="text-xs text-rose-300">{weightCheckError}</p>
              )}
            </>
          )}
        </section>
      )}

      {/* Full-Width 2-Column Colorful Food Diary */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F1F5F3]">Food Diary</h2>
          <span className="font-mono text-xs tabular-nums text-[#6E8277]">
            {foodEntries.length} item{foodEntries.length === 1 ? '' : 's'} logged
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 items-start">
          {MEAL_SECTIONS.map((sec) => {
            const items = foodEntries.filter((f) => f.mealType === sec.id);
            const secCal = items.reduce((s, x) => s + (x.calories || 0), 0);
            return (
              <div key={sec.id} className={`rounded-xl border ${sec.borderCls} bg-[#0D141E] overflow-hidden`}>
                <div className={`flex items-center justify-between border-b border-white/[0.06] ${sec.headerBg} px-4 py-3`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${sec.dotColor}`} />
                    <h3 className={`text-sm font-semibold ${sec.accentText}`}>{sec.label}</h3>
                    <span className="font-mono text-xs tabular-nums text-[#9BB0A5]">
                      {Math.round(secCal)} kcal
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLogger(sec.id)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${sec.addBtnCls}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                {items.length > 0 ? (
                  <div className="divide-y divide-white/[0.05]">
                    {items.map((entry) => {
                      const isExpanded = Boolean(entry.id && expandedEntryId === entry.id);
                      const srcBadge = SOURCE_LABELS[entry.source] || 'Logged';
                      const isDbBadge = entry.source === 'usda_search' || entry.source === 'barcode';
                      return (
                        <div key={entry.id} className="hover:bg-white/[0.015]">
                          <div className="flex items-center justify-between gap-2 px-4 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEntryId((prev) => (prev === entry.id ? null : entry.id || null))
                              }
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm text-[#F1F5F3] max-w-full">
                                  {entry.name}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-medium shrink-0 ${
                                    isDbBadge
                                      ? 'bg-[#2EE58B]/12 text-[#2EE58B]'
                                      : entry.source === 'manual'
                                      ? 'bg-white/[0.08] text-[#9BB0A5]'
                                      : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {srcBadge}
                                </span>
                              </div>
                              <div className="mt-0.5 text-xs text-[#6E8277]">
                                {entry.servingLabel}
                                {entry.brand ? ` · ${entry.brand}` : ''}
                              </div>
                            </button>
                            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                              <div className="text-right font-mono tabular-nums pr-1">
                                <div className="text-sm font-medium text-[#F1F5F3]">
                                  {Math.round(entry.calories)}
                                </div>
                                <div className="text-[11px] text-[#6E8277]">
                                  <span className="text-[#2EE58B]/80">P{Math.round(entry.proteinG)}</span>{' '}
                                  <span className="text-sky-300/80">C{Math.round(entry.carbsG)}</span>{' '}
                                  <span className="text-amber-300/80">F{Math.round(entry.fatG)}</span>
                                </div>
                              </div>
                              {entry.id && (
                                <button
                                  type="button"
                                  onClick={() => openEditEntry(entry)}
                                  aria-label={`Edit ${entry.name}`}
                                  className="rounded-lg p-1.5 text-[#6E8277] hover:bg-white/[0.06] hover:text-[#2EE58B]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {entry.id && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteFood(entry.id!)}
                                  aria-label={`Delete ${entry.name}`}
                                  className="rounded-lg p-1.5 text-[#6E8277] hover:bg-white/[0.06] hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-white/[0.05] bg-[#090E16]/70 px-4 py-3 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums text-[#9BB0A5]">
                                  <span>Fiber {entry.fiberG || 0}g</span>
                                  <span>Sugar {entry.sugarG || 0}g</span>
                                  <span>Sat Fat {entry.saturatedFatG || 0}g</span>
                                  <span>Chol. {entry.cholesterolMg || 0}mg</span>
                                  {entry.servingGrams > 0 && <span>Weight {entry.servingGrams}g</span>}
                                  {entry.barcode && <span>UPC {entry.barcode}</span>}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const { id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...clone } = entry;
                                    void onQuickLogFoods([clone]).catch((err) => {
                                      console.warn('Duplicate food failed:', err);
                                      setQuickError('Could not duplicate that food entry right now.');
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#121B27] px-2 py-1 text-[10px] font-medium text-[#9BB0A5] hover:border-[#2EE58B]/40 hover:text-[#2EE58B]"
                                >
                                  <Copy className="h-3 w-3" />
                                  Duplicate
                                </button>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums">
                                {MICRONUTRIENT_META.map((m) => (
                                  <div key={m.key} className="flex justify-between gap-1">
                                    <span className="font-sans text-[#6E8277] truncate">{m.label}</span>
                                    <span className="text-[#F1F5F3] shrink-0">
                                      {entry.micros?.[m.key] || 0}{m.unit}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="px-4 py-3.5 text-xs text-[#6E8277]">
                    No {sec.label.toLowerCase()} logged yet.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Edit Logged Food Modal */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#060A10]/85 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
          onClick={() => setEditingEntry(null)}
        >
          <form
            onSubmit={handleSaveEditedEntry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-sky-200/[0.12] border-b-0 sm:border-b bg-[#0D141E] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-[#F1F5F3]">Edit Food Entry</h3>
                <p className="truncate text-xs text-[#6E8277]">{editingEntry.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                aria-label="Close editor"
                className="rounded-lg p-1 text-[#9BB0A5] hover:bg-white/[0.08]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#9BB0A5]">
                <span>Scale Portion (updates all 24 micros too)</span>
                <span className="font-mono text-[#2EE58B]">{editScale}×</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[0.5, 0.75, 1, 1.5, 2].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyEditScaleMultiplier(preset)}
                    className={`flex-1 rounded-md py-1 font-mono text-xs border ${
                      Math.abs((Number(editScale) || 1) - preset) < 0.01
                        ? 'border-[#2EE58B]/50 bg-[#2EE58B]/15 text-[#2EE58B]'
                        : 'border-white/[0.1] bg-[#090E16] text-[#9BB0A5]'
                    }`}
                  >
                    {preset}×
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#9BB0A5]">Meal Slot</label>
                <select
                  value={editMealType}
                  onChange={(e) => setEditMealType(e.target.value as MealType)}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#090E16] px-3 py-2 text-xs text-[#F1F5F3]"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9BB0A5]">Calories (kcal)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editCalories}
                  onChange={(e) => setEditCalories(sanitizeDecimalInput(e.target.value, 6))}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#090E16] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9BB0A5]">Protein (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editProtein}
                  onChange={(e) => setEditProtein(sanitizeDecimalInput(e.target.value, 6))}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#090E16] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9BB0A5]">Carbs (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editCarbs}
                  onChange={(e) => setEditCarbs(sanitizeDecimalInput(e.target.value, 6))}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#090E16] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9BB0A5]">Fat (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editFat}
                  onChange={(e) => setEditFat(sanitizeDecimalInput(e.target.value, 6))}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#090E16] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9BB0A5]">Fiber (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editFiber}
                  onChange={(e) => setEditFiber(sanitizeDecimalInput(e.target.value, 6))}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#090E16] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                />
              </div>
            </div>

            {editError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {editError}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="flex-1 rounded-xl border border-white/[0.12] bg-[#17201C] px-4 py-2.5 text-xs font-medium text-[#9BB0A5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="flex-1 rounded-xl bg-[#2EE58B] px-4 py-2.5 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50"
              >
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Goal & Macro Scales Modal */}
      {showGoalScales && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#060A10]/85 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
          onClick={() => setShowGoalScales(false)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-sky-200/[0.12] border-b-0 sm:border-b bg-[#0D141E] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <GoalScalesEditor
              title="Weight Pace & Macro Split Scales"
              biometrics={profile.biometrics}
              targets={profile.targets}
              unitSystem={unit}
              adaptiveTdee={adaptiveEstimate.adaptiveTdee}
              adaptiveConfidencePct={adaptiveEstimate.confidencePct}
              adaptiveState={adaptiveEstimate.state}
              onSave={onUpdateGoals}
              onClose={() => setShowGoalScales(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
