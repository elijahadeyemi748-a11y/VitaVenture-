import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Globe,
  History,
  ImageUp,
  Loader2,
  Plus,
  RefreshCw,
  Scale,
  ScanBarcode,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

const FOOD_BARCODE_FORMATS = [
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE,
];
import {
  FoodEntry,
  FoodSourceCitation,
  MealType,
  Micronutrients,
  NormalizedFoodResult,
  UnitSystem,
} from '../types/app';
import {
  computeAtwaterCalories,
  emptyMicros,
  MICRONUTRIENT_META,
  sanitizeDecimalInput,
  scaleMicros,
  verifyBarcodeCheckDigit,
} from '../utils/nutrition';
import { compressImageForAi } from '../utils/image';
import { ApiError, parseApiJson } from '../utils/http';
import { getRecentFoods, saveRecentFood } from '../lib/recentFoods';

interface FoodLoggerModalProps {
  defaultMealType: MealType;
  initialTab?: LoggerTab;
  date: string;
  unitSystem: UnitSystem;
  onClose: () => void;
  onLogFoods: (
    entries: Array<Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
}

export type LoggerTab = 'ai' | 'usda' | 'barcode' | 'manual';

export const FoodLoggerModal: React.FC<FoodLoggerModalProps> = ({
  defaultMealType,
  initialTab = 'ai',
  date,
  unitSystem,
  onClose,
  onLogFoods,
}) => {
  const [tab, setTab] = useState<LoggerTab>(initialTab);
  const [mealType, setMealType] = useState<MealType>(defaultMealType);

  // AI Analyzer State
  const [aiMode, setAiMode] = useState<'meal' | 'label' | 'niche'>('meal');
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [aiText, setAiText] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiVerifiedBy, setAiVerifiedBy] = useState<string | null>(null);
  const [aiSources, setAiSources] = useState<FoodSourceCitation[]>([]);
  const [aiResults, setAiResults] = useState<NormalizedFoodResult[]>([]);
  const [aiRefineText, setAiRefineText] = useState('');
  const [aiRefining, setAiRefining] = useState(false);
  const [multipliers, setMultipliers] = useState<Record<string, number>>({});
  const [multiplierInputs, setMultiplierInputs] = useState<Record<string, string>>({});
  const [unitModes, setUnitModes] = useState<Record<string, 'servings' | 'g' | 'oz'>>({});
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [recentBarcodeFoods, setRecentBarcodeFoods] = useState<NormalizedFoodResult[]>(() =>
    getRecentFoods('barcode')
  );

  // Unified Database Search State (USDA + CNF + NIH DSLD + OpenFoodFacts)
  const [usdaQuery, setUsdaQuery] = useState('');
  const [dbFilter, setDbFilter] = useState<'all' | 'whole' | 'branded' | 'supplements' | 'global'>('all');
  const [dbPage, setDbPage] = useState(1);
  const [dbSourceCounts, setDbSourceCounts] = useState<{
    usdaCount: number;
    cnfCount?: number;
    swedenCount?: number;
    norwayCount?: number;
    dsldCount?: number;
    fatSecretCount?: number;
    openFoodFactsCount: number;
    usOffCount?: number;
    ukOffCount?: number;
    caOffCount?: number;
    frOffCount?: number;
    esOffCount?: number;
    offV2Count?: number;
  } | null>(null);
  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const [usdaLoading, setUsdaLoading] = useState(false);
  const [deepSearchLoading, setDeepSearchLoading] = useState(false);
  const [usdaResults, setUsdaResults] = useState<NormalizedFoodResult[]>([]);

  // Barcode State
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeAiLoading, setBarcodeAiLoading] = useState(false);
  const [barcodeRefreshing, setBarcodeRefreshing] = useState(false);
  const [barcodeCanTryAi, setBarcodeCanTryAi] = useState(false);
  const [barcodeResult, setBarcodeResult] = useState<NormalizedFoodResult | null>(null);
  const [barcodeCandidates, setBarcodeCandidates] = useState<NormalizedFoodResult[]>([]);
  const [barcodeRegistry, setBarcodeRegistry] = useState<string>('');
  const [barcodeProductHint, setBarcodeProductHint] = useState<string>('');
  const [barcodePhotoScanning, setBarcodePhotoScanning] = useState(false);
  const [scannerActive, setScannerActive] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const mountedRef = useRef(true);
  const tabRef = useRef<LoggerTab>(initialTab);
  const scannerTimerRef = useRef<number | null>(null);
  const scannerRunIdRef = useRef(0);
  const barcodeFileRef = useRef<HTMLInputElement | null>(null);

  // Manual Entry State
  const [manualName, setManualName] = useState('');
  const [manualServing, setManualServing] = useState('1 serving');
  const [manualServingGrams, setManualServingGrams] = useState('100');
  const [manualCal, setManualCal] = useState('');
  const [manualPro, setManualPro] = useState('');
  const [manualCarb, setManualCarb] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualFiber, setManualFiber] = useState('');
  const [manualSugar, setManualSugar] = useState('');
  const [manualSatFat, setManualSatFat] = useState('');
  const [manualChol, setManualChol] = useState('');
  const [manualSodium, setManualSodium] = useState('');
  const [showManualMicros, setShowManualMicros] = useState(false);
  const [manualMicros, setManualMicros] = useState<Record<keyof Micronutrients, string>>(() =>
    Object.fromEntries(MICRONUTRIENT_META.map((m) => [m.key, ''])) as Record<keyof Micronutrients, string>
  );

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up camera scanner on unmount or tab switch
  const stopScanner = async () => {
    scannerRunIdRef.current += 1;
    if (scannerTimerRef.current !== null) {
      window.clearTimeout(scannerTimerRef.current);
      scannerTimerRef.current = null;
    }
    const instance = scannerRef.current;
    scannerRef.current = null;
    try {
      if (instance && instance.isScanning) {
        await instance.stop();
      }
      if (instance) {
        instance.clear();
      }
    } catch {
      // ignore teardown errors
    } finally {
      if (mountedRef.current) {
        setScannerActive(false);
      }
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void stopScanner();
    };
  }, []);

  useEffect(() => {
    tabRef.current = tab;
    if (tab !== 'barcode') {
      void stopScanner();
    }
  }, [tab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const OZ_TO_G = 28.3495;

  const scaleFood = (item: NormalizedFoodResult, mult: number): Omit<FoodEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> => {
    const r = (n: number) => Math.round((n || 0) * mult * 10) / 10;
    const mode = unitModes[item.id] || 'servings';
    const scaledGrams = Math.round((item.servingGrams || 0) * mult);
    const label =
      mode === 'g' && scaledGrams > 0
        ? `${scaledGrams} g`
        : mode === 'oz' && scaledGrams > 0
        ? `${Math.round((scaledGrams / OZ_TO_G) * 10) / 10} oz (${scaledGrams}g)`
        : mult === 1
        ? item.servingLabel
        : `${Math.round(mult * 100) / 100}× ${item.servingLabel}`;
    return {
      date,
      mealType,
      source: item.source,
      name: item.name,
      brand: item.brand || '',
      servingLabel: label.slice(0, 80),
      servingGrams: scaledGrams,
      servings: Math.max(0.01, Math.min(100, Math.round(mult * 100) / 100)),
      barcode: item.barcode || '',
      calories: Math.round((item.calories || 0) * mult),
      proteinG: r(item.proteinG),
      carbsG: r(item.carbsG),
      fatG: r(item.fatG),
      fiberG: r(item.fiberG),
      sugarG: r(item.sugarG),
      saturatedFatG: r(item.saturatedFatG),
      cholesterolMg: r(item.cholesterolMg),
      micros: scaleMicros(item.micros, mult, 2),
    };
  };

  const applyUsdaReferenceToItem = (itemId: string) => {
    const replaceMatch = (list: NormalizedFoodResult[]) =>
      list.map((it) => {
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
          atwaterCalories: computeAtwaterCalories(m.proteinG, m.carbsG, m.fatG, m.fiberG),
        };
      });
    setAiResults((prev) => replaceMatch(prev));
    setUsdaResults((prev) => replaceMatch(prev));
  };

  const setItemUnitMode = (item: NormalizedFoodResult, nextMode: 'servings' | 'g' | 'oz') => {
    const currentMult = multipliers[item.id] ?? 1;
    const baseGrams = Math.max(1, item.servingGrams || 100);
    setUnitModes((prev) => ({ ...prev, [item.id]: nextMode }));
    if (nextMode === 'servings') {
      setMultiplierInputs((prev) => ({ ...prev, [item.id]: String(Math.round(currentMult * 100) / 100) }));
    } else if (nextMode === 'g') {
      setMultiplierInputs((prev) => ({ ...prev, [item.id]: String(Math.round(baseGrams * currentMult)) }));
    } else {
      const ozVal = Math.round(((baseGrams * currentMult) / OZ_TO_G) * 10) / 10;
      setMultiplierInputs((prev) => ({ ...prev, [item.id]: String(ozVal) }));
    }
  };

  const applyItemGramWeight = (item: NormalizedFoodResult, grams: number) => {
    const baseGrams = Math.max(1, item.servingGrams || 100);
    const mult = Math.max(0.05, Math.min(50, grams / baseGrams));
    setUnitModes((prev) => ({ ...prev, [item.id]: 'g' }));
    setMultipliers((prev) => ({ ...prev, [item.id]: mult }));
    setMultiplierInputs((prev) => ({ ...prev, [item.id]: String(Math.round(grams)) }));
  };

  // Handle Photo Upload with client-side compression for phone camera shots
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const { dataUrl, mimeType } = await compressImageForAi(file, 1280, 0.82);
      if (dataUrl.length > 8_500_000) {
        setError('That image is still too large after compression. Please pick a smaller photo.');
        return;
      }
      setPhotoPreview(dataUrl);
      setPhotoBase64(dataUrl);
      setPhotoMime(mimeType);
    } catch (err: any) {
      setError(err?.message || 'Could not load that photo.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // Call Gemini AI Analyzer (supports Meal Photo/Text, Nutrition Label OCR, and Web-Grounded Niche Lookup)
  const handleAnalyzeAI = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (aiMode === 'label' && !photoBase64) {
      setError('Upload or snap a photo of the Nutrition Facts label first.');
      return;
    }
    if (!aiText.trim() && !photoBase64) {
      setError('Enter a meal or niche food description, or upload a photo first.');
      return;
    }
    setError(null);
    setAiLoading(true);
    setAiResults([]);
    setAiNote(null);
    setAiVerifiedBy(null);
    setAiSources([]);
    try {
      const res = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: aiText.trim(),
          imageBase64: photoBase64 || undefined,
          mimeType: photoMime,
          unitSystem,
          mode: aiMode,
          useWebSearch: aiMode === 'niche' ? true : useWebSearch,
        }),
      });
      const data = await parseApiJson(res, 'AI food analysis failed.');
      const items: NormalizedFoodResult[] = data.items || [];
      setAiResults(items);
      const multMap: Record<string, number> = {};
      const inputMap: Record<string, string> = {};
      items.forEach((it) => {
        multMap[it.id] = 1;
        inputMap[it.id] = '1';
      });
      setMultipliers(multMap);
      setMultiplierInputs(inputMap);
      setUnitModes({});
      setAiNote(data.confidenceNote || null);
      setAiVerifiedBy(data.verifiedBy || null);
      setAiSources(Array.isArray(data.sources) ? data.sources : []);
      setAiRefineText('');
    } catch (err: any) {
      setError(err?.message || 'Could not analyze food.');
    } finally {
      setAiLoading(false);
    }
  };

  // Refine previous AI breakdown with natural language
  const handleRefineAI = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = aiRefineText.trim();
    if (!ref || aiResults.length === 0) return;
    setError(null);
    setAiRefining(true);
    try {
      const res = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refinement: ref,
          mode: aiMode,
          useWebSearch,
          previousItems: aiResults.map((it) => {
            const m = multipliers[it.id] ?? 1;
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
          unitSystem,
        }),
      });
      const data = await parseApiJson(res, 'Could not refine meal.');
      const items: NormalizedFoodResult[] = data.items || [];
      setAiResults(items);
      const multMap: Record<string, number> = {};
      const inputMap: Record<string, string> = {};
      items.forEach((it) => {
        multMap[it.id] = 1;
        inputMap[it.id] = '1';
      });
      setMultipliers(multMap);
      setMultiplierInputs(inputMap);
      setUnitModes({});
      setAiNote(data.confidenceNote || null);
      if (data.verifiedBy) setAiVerifiedBy(data.verifiedBy);
      if (Array.isArray(data.sources) && data.sources.length > 0) setAiSources(data.sources);
      setAiRefineText('');
    } catch (err: any) {
      setError(err?.message || 'Could not refine meal.');
    } finally {
      setAiRefining(false);
    }
  };

  // Call Unified Multi-Database Search (USDA + Health Canada CNF + NIH DSLD + OpenFoodFacts)
  const runUnifiedSearch = async (
    queryText: string,
    filterVal: 'all' | 'whole' | 'branded' | 'supplements' | 'global',
    pageNum = 1,
    append = false
  ) => {
    if (queryText.trim().length < 2) {
      setError('Enter at least 2 characters to search the food databases.');
      return;
    }
    setError(null);
    setUsdaLoading(true);
    if (!append) {
      setDbWarning(null);
      setDbSourceCounts(null);
    }
    try {
      const params = new URLSearchParams({
        query: queryText.trim(),
        filter: filterVal,
        page: String(pageNum),
      });
      const res = await fetch(`/api/foods/search?${params.toString()}`);
      const data = await parseApiJson(res, 'Food database search failed.');
      const items: NormalizedFoodResult[] = data.foods || [];
      setUsdaResults((prev) => (append ? [...prev, ...items] : items));
      setDbPage(pageNum);
      setDbSourceCounts(data.sourcesQueried || null);
      setDbWarning(data.warning || null);
      const multMap: Record<string, number> = {};
      const inputMap: Record<string, string> = {};
      items.forEach((it) => {
        multMap[it.id] = 1;
        inputMap[it.id] = '1';
      });
      setMultipliers((prev) => ({ ...prev, ...multMap }));
      setMultiplierInputs((prev) => ({ ...prev, ...inputMap }));
    } catch (err: any) {
      setError(err?.message || 'Failed to search nutrition databases.');
    } finally {
      setUsdaLoading(false);
    }
  };

  const handleSearchUsda = async (e: React.FormEvent) => {
    e.preventDefault();
    await runUnifiedSearch(usdaQuery, dbFilter, 1, false);
  };

  // Deep AI Web Search directly from Search tab for extremely niche foods
  const handleDeepAiSearchFromDb = async () => {
    const q = usdaQuery.trim();
    if (q.length < 2) return;
    setError(null);
    setDeepSearchLoading(true);
    try {
      const res = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: q,
          mode: 'niche',
          useWebSearch: true,
          unitSystem,
        }),
      });
      const data = await parseApiJson(res, 'Deep AI search failed.');
      const items: NormalizedFoodResult[] = data.items || [];
      if (items.length === 0) {
        setError('Could not find nutrition facts for that specific food. Try adding brand or portion details.');
        return;
      }
      setUsdaResults((prev) => [...items, ...prev]);
      const multMap: Record<string, number> = {};
      const inputMap: Record<string, string> = {};
      items.forEach((it) => {
        multMap[it.id] = 1;
        inputMap[it.id] = '1';
        setExpandedIds((prev) => ({ ...prev, [it.id]: true }));
      });
      setMultipliers((prev) => ({ ...prev, ...multMap }));
      setMultiplierInputs((prev) => ({ ...prev, ...inputMap }));
    } catch (err: any) {
      setError(err?.message || 'Deep AI search failed.');
    } finally {
      setDeepSearchLoading(false);
    }
  };

  // Barcode Lookup (USDA Branded + OpenFoodFacts variants + Web Grounded verification)
  const lookupBarcode = async (rawCode: string, aiFallback = false, refreshLatest = false) => {
    const clean = rawCode.replace(/[^0-9]/g, '');
    if (clean.length < 6) {
      setError('Enter a valid barcode (6–18 digits).');
      return;
    }
    setError(null);
    setBarcodeProductHint('');
    if (refreshLatest) {
      setBarcodeRefreshing(true);
    } else if (aiFallback) {
      setBarcodeAiLoading(true);
    } else {
      setBarcodeLoading(true);
      setBarcodeResult(null);
      setBarcodeCandidates([]);
      setBarcodeRegistry('');
      setBarcodeCanTryAi(false);
    }
    try {
      const params = new URLSearchParams();
      if (aiFallback) params.set('aiFallback', '1');
      if (refreshLatest) params.set('refreshLatest', '1');
      const qs = params.toString();
      const url = `/api/usda/barcode/${encodeURIComponent(clean)}${qs ? `?${qs}` : ''}`;
      const res = await fetch(url);
      const data = await parseApiJson(res, 'Barcode not found.');
      const primaryFood: NormalizedFoodResult = data.food;
      const alternates: NormalizedFoodResult[] = Array.isArray(data.alternates) ? data.alternates : [];
      const allCandidates = [primaryFood, ...alternates];

      setBarcodeResult(primaryFood);
      setBarcodeCandidates(allCandidates);
      setBarcodeRegistry(data.registry || 'USDA FoodData Central');
      setBarcodeCanTryAi(false);

      const multMap: Record<string, number> = {};
      const inputMap: Record<string, string> = {};
      const expMap: Record<string, boolean> = {};
      allCandidates.forEach((cand) => {
        multMap[cand.id] = 1;
        inputMap[cand.id] = '1';
        expMap[cand.id] = true;
      });
      setMultipliers((prev) => ({ ...prev, ...multMap }));
      setMultiplierInputs((prev) => ({ ...prev, ...inputMap }));
      setExpandedIds((prev) => ({ ...prev, ...expMap }));
    } catch (err: any) {
      if (err instanceof ApiError && err.payload?.canTryAiFallback) {
        setBarcodeCanTryAi(true);
      }
      setError(err?.message || 'Barcode lookup failed.');
    } finally {
      setBarcodeLoading(false);
      setBarcodeAiLoading(false);
      setBarcodeRefreshing(false);
    }
  };

  // Live Camera Scanner
  const startScanner = async () => {
    setError(null);
    await stopScanner();
    if (!mountedRef.current || tabRef.current !== 'barcode') return;
    const runId = ++scannerRunIdRef.current;
    setScannerActive(true);
    // Allow container div to mount first
    scannerTimerRef.current = window.setTimeout(async () => {
      scannerTimerRef.current = null;
      if (!mountedRef.current || tabRef.current !== 'barcode' || scannerRunIdRef.current !== runId) {
        return;
      }
      const readerEl = document.getElementById('nutriquest-barcode-reader');
      if (!readerEl) {
        if (mountedRef.current) {
          setScannerActive(false);
          setError('Camera preview could not initialize. Please try again or enter the barcode manually.');
        }
        return;
      }
      const html5QrCode = new Html5Qrcode('nutriquest-barcode-reader', {
        formatsToSupport: FOOD_BARCODE_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      scannerRef.current = html5QrCode;
      const scanConfig = {
        fps: 12,
        qrbox: (vw: number, vh: number) => ({
          width: Math.max(180, Math.min(Math.round(vw * 0.85), 320)),
          height: Math.max(100, Math.min(Math.round(vh * 0.45), 160)),
        }),
        disableFlip: false,
      };
      const onScanSuccess = async (decodedText: string) => {
        if (!mountedRef.current || scannerRunIdRef.current !== runId) return;
        const cleanDigits = String(decodedText || '').replace(/[^0-9]/g, '');
        if (cleanDigits.length < 6) return;
        setBarcodeInput(cleanDigits);
        await stopScanner();
        if (mountedRef.current) {
          await lookupBarcode(cleanDigits);
        }
      };
      try {
        try {
          await html5QrCode.start(
            { facingMode: 'environment' },
            {
              ...scanConfig,
              videoConstraints: {
                facingMode: 'environment',
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
            },
            onScanSuccess,
            () => {
              // ignore continuous frame misses
            }
          );
        } catch {
          // Fallback to basic environment camera constraint if device rejects HD videoConstraints
          await html5QrCode.start(
            { facingMode: 'environment' },
            scanConfig,
            onScanSuccess,
            () => {
              // ignore continuous frame misses
            }
          );
        }
        // Handle unmount or tab switch that happened while start() was awaiting permission
        if (!mountedRef.current || tabRef.current !== 'barcode' || scannerRunIdRef.current !== runId) {
          try {
            if (html5QrCode.isScanning) {
              await html5QrCode.stop();
            }
            html5QrCode.clear();
          } catch {
            // ignore teardown errors
          }
          if (scannerRef.current === html5QrCode) {
            scannerRef.current = null;
          }
          if (mountedRef.current) {
            setScannerActive(false);
          }
        }
      } catch {
        if (scannerRef.current === html5QrCode) {
          scannerRef.current = null;
        }
        if (mountedRef.current && tabRef.current === 'barcode' && scannerRunIdRef.current === runId) {
          setScannerActive(false);
          setError(
            'Could not access the camera for barcode scanning. Allow camera permissions, tap "Upload Barcode" to snap a photo, or type the UPC/EAN digits below.'
          );
        }
      }
    }, 100);
  };

  // Decode barcode directly from an uploaded/snapped photo (native bar decode + AI Vision digit OCR fallback)
  const handleBarcodePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
      setError(null);
      setBarcodeProductHint('');
      setBarcodePhotoScanning(true);
      let qr: Html5Qrcode | null = null;
      try {
        await stopScanner();
        const tempId = 'nutriquest-barcode-file-decoder';
        let digits = '';

        // 1. Try fast local barcode bar decoding (with native BarcodeDetector + retail formats)
        try {
          qr = new Html5Qrcode(tempId, {
            formatsToSupport: FOOD_BARCODE_FORMATS,
            experimentalFeatures: { useBarCodeDetectorIfSupported: true },
            verbose: false,
          });
          const decoded = await qr.scanFile(file, false);
          digits = String(decoded || '').replace(/[^0-9]/g, '');
        } catch {
          digits = '';
        } finally {
          if (qr) {
            try {
              qr.clear();
            } catch {
              // ignore clear error
            }
            qr = null;
          }
        }

        // 2. Fallback: Gemini Vision reads the printed UPC/EAN digits off curved/glary/low-contrast photos
        let productHint = '';
        if (digits.length < 6) {
          try {
            const { dataUrl, mimeType } = await compressImageForAi(file, 1280, 0.85);
            const aiRes = await fetch('/api/ai/read-barcode', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
            });
            if (aiRes.ok) {
              const aiData = await aiRes.json();
              digits = String(aiData.barcode || '').replace(/[^0-9]/g, '');
              productHint = String(aiData.productHint || '').trim();
            }
          } catch {
            // handled below
          }
        }

        if (digits.length < 6) {
          if (productHint) setBarcodeProductHint(productHint);
          throw new Error(
            productHint
              ? `VALIDATION:Could not read barcode digits for "${productHint}". Try cropping closer to the numbers, tap Search below, or use "Snap Label".`
              : 'VALIDATION:Could not read a barcode from that image. Ensure the UPC bars and numbers are sharp, or tap "Snap Label" to scan the Nutrition Facts.'
          );
        }
        setBarcodeInput(digits);
        await lookupBarcode(digits, false);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.startsWith('VALIDATION:')) {
        setError(msg.slice('VALIDATION:'.length));
      } else {
        setError('Could not read a barcode from that image. Ensure the UPC bars are sharp and well-lit, or snap the Nutrition Facts label instead.');
      }
    } finally {
      setBarcodePhotoScanning(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleCommitItems = async (items: NormalizedFoodResult[]) => {
    if (items.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const entries = items.map((it) => {
        saveRecentFood(it);
        return scaleFood(it, multipliers[it.id] || 1);
      });
      await onLogFoods(entries);
      setRecentBarcodeFoods(getRecentFoods('barcode'));
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save food log.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pro = Number(manualPro) || 0;
    const carb = Number(manualCarb) || 0;
    const fat = Number(manualFat) || 0;
    const fib = Number(manualFiber) || 0;
    const cal = manualCal.trim() ? Math.round(Number(manualCal) || 0) : computeAtwaterCalories(pro, carb, fat, fib);
    if (!manualName.trim() || (!manualCal.trim() && cal <= 0)) {
      setError('Food name and calories (or macros) are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const parsedMicros: Micronutrients = emptyMicros();
      for (const m of MICRONUTRIENT_META) {
        parsedMicros[m.key] = Math.max(0, Number(manualMicros[m.key]) || 0);
      }
      parsedMicros.sodiumMg = Math.max(0, Number(manualMicros.sodiumMg || manualSodium) || 0);
      await onLogFoods([
        {
          date,
          mealType,
          source: 'manual',
          name: manualName.trim(),
          brand: '',
          servingLabel: manualServing.trim() || '1 serving',
          servingGrams: Math.max(1, Math.round(Number(manualServingGrams) || 100)),
          servings: 1,
          barcode: '',
          calories: cal,
          proteinG: pro,
          carbsG: carb,
          fatG: fat,
          fiberG: fib,
          sugarG: Number(manualSugar) || 0,
          saturatedFatG: Number(manualSatFat) || 0,
          cholesterolMg: Number(manualChol) || 0,
          micros: parsedMicros,
        },
      ]);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not log food.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderResultCard = (item: NormalizedFoodResult, showAddBtn = true) => {
    const mult = multipliers[item.id] ?? 1;
    const mode = unitModes[item.id] || 'servings';
    const baseGrams = Math.max(1, item.servingGrams || 100);
    const expanded = Boolean(expandedIds[item.id]);
    const badgeLabel = item.verifiedBy || item.dataType || '';
    const isAiSource = badgeLabel.includes('AI') || badgeLabel.includes('OCR');
    const r1 = (n: number) => Math.round((n || 0) * mult * 10) / 10;
    const scaledCal = Math.round(item.calories * mult);
    const scaledAtwater = computeAtwaterCalories(r1(item.proteinG), r1(item.carbsG), r1(item.fatG), r1(item.fiberG));
    const atwaterGap = scaledCal > 0 ? Math.abs(scaledCal - scaledAtwater) : 0;
    const atwaterHighDiff = scaledCal >= 40 && atwaterGap > 25 && atwaterGap / scaledCal > 0.18;
    const hasUsdaMatch = Boolean(item.usdaMatch && !badgeLabel.includes('Calibrated'));

    return (
      <div
        key={item.id}
        className="rounded-xl border border-white/[0.08] bg-[#111714] p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-[#F1F5F3] max-w-full">
                {item.name}
              </span>
              {badgeLabel && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0 ${
                    isAiSource
                      ? 'bg-[#F5A623]/15 text-[#F5A623]'
                      : 'bg-[#2EE58B]/12 text-[#2EE58B]'
                  }`}
                >
                  {badgeLabel}
                </span>
              )}
              {item.labelDate && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium shrink-0 ${
                    item.isStaleLabel
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                  }`}
                >
                  {item.isStaleLabel ? `Older DB ${item.labelDate}` : `Label ${item.labelDate}`}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-xs text-[#6E8277]">
              {item.brand ? `${item.brand} · ` : ''}
              {mode === 'g'
                ? `${Math.round(baseGrams * mult)} g`
                : mode === 'oz'
                ? `${Math.round(((baseGrams * mult) / OZ_TO_G) * 10) / 10} oz (${Math.round(baseGrams * mult)}g)`
                : item.servingLabel}
              {mode === 'servings' && item.servingGrams > 0 && mult !== 1
                ? ` → ${Math.round(item.servingGrams * mult)}g`
                : ''}
            </div>
            {item.reasoning && (
              <div className="mt-1 text-[11px] text-[#9BB0A5] leading-snug">
                {item.reasoning}
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
              <span className="font-semibold text-[#2EE58B]">
                {scaledCal} kcal
              </span>
              <span className="text-[#F1F5F3]">P {r1(item.proteinG)}g</span>
              <span className="text-[#9BB0A5]">C {r1(item.carbsG)}g</span>
              <span className="text-[#9BB0A5]">F {r1(item.fatG)}g</span>
              <span className="text-[#6E8277]">Fib {r1(item.fiberG)}g</span>
              <button
                type="button"
                onClick={() =>
                  setExpandedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                }
                className="inline-flex items-center gap-0.5 font-sans text-[11px] font-medium text-sky-300 hover:text-sky-200"
              >
                {expanded ? 'Hide micros' : '24 micros'}
                {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 sm:justify-end">
            {/* Unit Mode Toggle (srv / g / oz) for kitchen-scale precision */}
            <div className="flex items-center rounded-md border border-white/[0.1] bg-[#0A0E0C] p-0.5">
              {(['servings', 'g', 'oz'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setItemUnitMode(item, m)}
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                    mode === m
                      ? 'bg-[#2EE58B]/20 text-[#2EE58B]'
                      : 'text-[#6E8277] hover:text-[#F1F5F3]'
                  }`}
                >
                  {m === 'servings' ? 'srv' : m}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <Scale className="h-3 w-3 text-[#6E8277] shrink-0" />
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label={`Amount in ${mode}`}
                value={
                  multiplierInputs[item.id] ??
                  (mode === 'g'
                    ? String(Math.round(baseGrams * mult))
                    : mode === 'oz'
                    ? String(Math.round(((baseGrams * mult) / OZ_TO_G) * 10) / 10)
                    : String(mult))
                }
                onChange={(e) => {
                  const raw = sanitizeDecimalInput(e.target.value, 7);
                  setMultiplierInputs((prev) => ({ ...prev, [item.id]: raw }));
                  const parsed = Number(raw);
                  if (raw.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
                    const nextMult =
                      mode === 'g'
                        ? parsed / baseGrams
                        : mode === 'oz'
                        ? (parsed * OZ_TO_G) / baseGrams
                        : parsed;
                    setMultipliers((prev) => ({
                      ...prev,
                      [item.id]: Math.max(0.05, Math.min(50, nextMult)),
                    }));
                  }
                }}
                onBlur={() => {
                  const raw = multiplierInputs[item.id] ?? '';
                  const parsed = Number(raw);
                  if (raw.trim() === '' || !Number.isFinite(parsed) || parsed <= 0) {
                    setItemUnitMode(item, mode);
                  }
                }}
                className="w-16 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-2 py-1 font-mono text-xs tabular-nums text-[#F1F5F3]"
              />
            </div>

            {showAddBtn && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleCommitItems([item])}
                className="flex items-center gap-1 rounded-lg bg-[#2EE58B] px-3 py-1.5 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Log
              </button>
            )}
          </div>
        </div>

        {/* Serving Option Chips + Quick Multipliers */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[0.5, 1, 1.5, 2].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setUnitModes((prev) => ({ ...prev, [item.id]: 'servings' }));
                setMultipliers((prev) => ({ ...prev, [item.id]: preset }));
                setMultiplierInputs((prev) => ({ ...prev, [item.id]: String(preset) }));
              }}
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                mode === 'servings' && Math.abs(mult - preset) < 0.01
                  ? 'bg-[#2EE58B]/20 text-[#2EE58B] border border-[#2EE58B]/40'
                  : 'bg-[#0A0E0C] text-[#6E8277] border border-white/[0.08] hover:text-[#F1F5F3]'
              }`}
            >
              {preset}×
            </button>
          ))}
          {item.servingOptions?.slice(1, 4).map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => applyItemGramWeight(item, opt.grams)}
              className={`rounded-md px-1.5 py-0.5 text-[10px] transition-colors border ${
                mode === 'g' && Math.abs(baseGrams * mult - opt.grams) < 1
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                  : 'bg-[#0A0E0C] text-[#9BB0A5] border-white/[0.08] hover:text-[#F1F5F3]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* USDA Reference Cross-Check Banner for AI-analyzed foods */}
        {hasUsdaMatch && item.usdaMatch && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2EE58B]/20 bg-[#2EE58B]/[0.05] px-2.5 py-1.5 text-[11px]">
            <div className="min-w-0 flex-1 text-[#9BB0A5]">
              <span className="inline-flex items-center gap-1 font-medium text-[#2EE58B]">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                USDA {item.usdaMatch.dataType}:
              </span>{' '}
              <span className="truncate">{item.usdaMatch.name}</span>{' '}
              <span className="font-mono text-[#F1F5F3] tabular-nums">
                ({Math.round(item.usdaMatch.calories * mult)} kcal · P{Math.round(item.usdaMatch.proteinG * mult)} C{Math.round(item.usdaMatch.carbsG * mult)} F{Math.round(item.usdaMatch.fatG * mult)})
              </span>
            </div>
            <button
              type="button"
              onClick={() => applyUsdaReferenceToItem(item.id)}
              className="shrink-0 rounded-md border border-[#2EE58B]/40 bg-[#2EE58B]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2EE58B] hover:bg-[#2EE58B]/25"
            >
              Use USDA
            </button>
          </div>
        )}

        {/* Expandable Full Micronutrients, Atwater Check & Verified Sources Drawer */}
        {expanded && (
          <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-[#9BB0A5]">
              <span>Net Carbs {Math.max(0, Math.round((r1(item.carbsG) - r1(item.fiberG)) * 10) / 10)}g</span>
              <span>Sugar {r1(item.sugarG)}g</span>
              <span>Sat Fat {r1(item.saturatedFatG)}g</span>
              <span>Chol. {r1(item.cholesterolMg)}mg</span>
              {item.servingGrams > 0 && <span>Weight {Math.round(item.servingGrams * mult)}g</span>}
              <span className={atwaterHighDiff ? 'text-amber-300' : 'text-[#2EE58B]'}>
                4-4-9 check {scaledAtwater} kcal
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 rounded-lg bg-[#0A0E0C] p-2.5 font-mono text-[11px] tabular-nums">
              {MICRONUTRIENT_META.map((m) => (
                <div key={m.key} className="flex items-center justify-between gap-1">
                  <span className="font-sans text-[#6E8277] truncate">{m.label}</span>
                  <span className="text-[#F1F5F3]">
                    {Math.round((item.micros?.[m.key] || 0) * mult * 100) / 100}
                    {m.unit}
                  </span>
                </div>
              ))}
            </div>
            {item.sources && item.sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="text-[#6E8277]">Sources:</span>
                {item.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-300 hover:bg-sky-500/20"
                  >
                    <span className="truncate max-w-[140px]">{src.title}</span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#05080E]/85 p-0 sm:items-center sm:p-4 backdrop-blur-sm">
      <div className="flex h-[96dvh] sm:h-auto sm:max-h-[94dvh] sm:min-h-[82dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-sky-200/[0.12] border-b-0 sm:border-b bg-[#0D131D] shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sky-200/[0.08] bg-[#0B111A] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h2 className="text-lg sm:text-xl font-semibold text-[#F1F5F9]">Log Food</h2>
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="rounded-lg border border-sky-200/[0.14] bg-[#141D29] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#F1F5F9]"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close food logger"
            className="rounded-lg p-1.5 text-[#9CB0C4] hover:bg-white/[0.08] hover:text-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-4 gap-1.5 border-b border-sky-200/[0.08] bg-[#090E16] p-2">
          {[
            { id: 'ai', label: 'AI Calorie Scanner', shortLabel: 'AI Scan', icon: Sparkles },
            { id: 'usda', label: 'Food Database Search', shortLabel: 'Database', icon: Search },
            { id: 'barcode', label: 'Barcode Scanner', shortLabel: 'Barcode', icon: ScanBarcode },
            { id: 'manual', label: 'Manual Entry', shortLabel: 'Manual', icon: Plus },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id as LoggerTab);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl py-2.5 sm:py-3 px-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#2EE58B] to-[#14B8A6] text-[#06130E] shadow-[0_2px_12px_rgba(46,229,139,0.22)]'
                    : 'text-[#9CB0C4] hover:bg-[#141D29] hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">{t.shortLabel}</span>
                <span className="hidden sm:inline truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* TAB: AI TEXT & PHOTO */}
          {tab === 'ai' && (
            <div className="space-y-4">
              {/* AI Sub-Mode Switcher + Web Grounding Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-[#0A0E0C] p-1 border border-white/[0.08]">
                  {[
                    { id: 'meal', label: 'Meal / Photo', icon: Sparkles },
                    { id: 'label', label: 'Label OCR', icon: FileText },
                    { id: 'niche', label: 'Niche Food', icon: Globe },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = aiMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setAiMode(m.id as 'meal' | 'label' | 'niche');
                          if (m.id === 'niche') setUseWebSearch(true);
                          setError(null);
                        }}
                        className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#17201C] text-[#2EE58B]'
                            : 'text-[#6E8277] hover:text-[#F1F5F3]'
                        }`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {aiMode !== 'label' && (
                  <button
                    type="button"
                    onClick={() => setUseWebSearch((v) => !v)}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      useWebSearch || aiMode === 'niche'
                        ? 'border-[#2EE58B]/40 bg-[#2EE58B]/10 text-[#2EE58B]'
                        : 'border-white/[0.1] bg-[#0A0E0C] text-[#6E8277]'
                    }`}
                  >
                    <Globe className="h-3 w-3" />
                    Web Verify {useWebSearch || aiMode === 'niche' ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>

              <form onSubmit={handleAnalyzeAI} className="space-y-4">
                <textarea
                  rows={5}
                  value={aiText}
                  onChange={(e) => setAiText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleAnalyzeAI();
                    }
                  }}
                  placeholder={
                    aiMode === 'label'
                      ? 'Optional note (e.g. "I ate 2 servings of this bag"). Snap or upload the Nutrition Facts label below.'
                      : aiMode === 'niche'
                      ? 'Enter any ultra-niche, restaurant, cultural, or brand-new food (e.g. "Erewhon strawberry glaze smoothie" or "200g Ethiopian doro wat with 1 injera")'
                      : "Describe your meal (e.g. '6 oz grilled salmon, 1 cup cooked jasmine rice, roasted broccoli with 1 tsp olive oil') or snap a plate photo"
                  }
                  className="w-full min-h-[140px] sm:min-h-[165px] rounded-xl border border-sky-200/[0.15] bg-[#090E16] px-4 py-3.5 text-sm sm:text-base leading-relaxed text-[#F1F5F9] placeholder:text-[#6C8197] focus:border-[#2EE58B] focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-xl border border-sky-200/[0.16] bg-[#141D29] px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium text-[#F1F5F9] hover:bg-[#1C2838]"
                  >
                    <Upload className="h-4 w-4 text-sky-300" />
                    {photoPreview
                      ? 'Change Photo'
                      : aiMode === 'label'
                      ? 'Snap Nutrition Label'
                      : 'Upload / Snap Photo'}
                  </button>

                  {photoPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoPreview(null);
                        setPhotoBase64(null);
                      }}
                      className="text-xs sm:text-sm text-[#9CB0C4] hover:text-rose-300"
                    >
                      Remove Photo
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="ml-auto flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2EE58B] to-[#14B8A6] px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-[#06130E] shadow-[0_2px_14px_rgba(46,229,139,0.24)] hover:brightness-110 disabled:opacity-50"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {useWebSearch && !photoBase64 ? 'Verifying...' : 'Analyzing...'}
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        {aiMode === 'label' ? 'Read Label' : aiMode === 'niche' ? 'Deep Lookup' : 'Analyze Meal'}
                      </>
                    )}
                  </button>
                </div>

                {photoPreview && (
                  <div className="overflow-hidden rounded-xl border border-sky-200/[0.12] bg-[#090E16]">
                    <img
                      src={photoPreview}
                      alt="Uploaded meal preview"
                      className="max-h-72 w-full object-cover"
                    />
                  </div>
                )}
              </form>

              {aiResults.length > 0 && (
                <div className="space-y-3 border-t border-white/[0.08] pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#F1F5F3]">
                        <span>Analyzed Breakdown ({aiResults.length})</span>
                        {aiVerifiedBy && (
                          <span className="rounded bg-[#2EE58B]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#2EE58B]">
                            {aiVerifiedBy}
                          </span>
                        )}
                      </div>
                      {aiNote && <div className="mt-0.5 text-xs text-[#6E8277]">{aiNote}</div>}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleCommitItems(aiResults)}
                      className="rounded-lg bg-[#F5A623] px-3.5 py-1.5 text-xs font-semibold text-[#170F02] hover:bg-[#E0951A] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      Log All Items
                    </button>
                  </div>

                  {aiSources.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="text-[#6E8277]">Web sources:</span>
                      {aiSources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-300 hover:bg-sky-500/20"
                        >
                          <span className="truncate max-w-[150px]">{src.title}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {aiResults.map((item) => renderResultCard(item))}
                  </div>
                  <form onSubmit={handleRefineAI} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={aiRefineText}
                      onChange={(e) => setAiRefineText(e.target.value)}
                      placeholder="Refine with AI (e.g. 'only ate half the rice, add 1 tbsp olive oil')"
                      className="min-w-0 flex-1 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 text-xs text-[#F1F5F3] placeholder:text-[#6E8277] focus:border-[#2EE58B] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={aiRefining || !aiRefineText.trim()}
                      className="flex items-center gap-1 rounded-lg border border-[#2EE58B]/40 bg-[#2EE58B]/15 px-3 py-2 text-xs font-semibold text-[#2EE58B] hover:bg-[#2EE58B]/25 disabled:opacity-50 whitespace-nowrap"
                    >
                      {aiRefining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      Refine
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* TAB: UNIFIED DATABASE SEARCH (USDA + OPENFOODFACTS + DEEP AI) */}
          {tab === 'usda' && (
            <div className="space-y-4">
              <form onSubmit={handleSearchUsda} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={usdaQuery}
                  onChange={(e) => setUsdaQuery(e.target.value)}
                  placeholder="Search USDA, CNF Lab, Supplements & Global DBs — e.g. chicken breast, whey protein, Chipotle bowl"
                  className="min-w-0 flex-1 rounded-xl border border-sky-200/[0.16] bg-[#090E16] px-4 py-3.5 text-sm sm:text-base text-[#F1F5F9] placeholder:text-[#6C8197] focus:border-[#2EE58B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={usdaLoading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2EE58B] to-[#14B8A6] px-6 py-3.5 text-sm font-semibold text-[#06130E] hover:brightness-110 disabled:opacity-50 whitespace-nowrap"
                >
                  {usdaLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  Search DB
                </button>
              </form>

              {/* Database Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { id: 'all', label: 'All DBs' },
                    { id: 'whole', label: 'Whole Foods' },
                    { id: 'branded', label: 'Branded' },
                    { id: 'supplements', label: 'Supplements' },
                    { id: 'global', label: 'Global' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        const next = f.id as 'all' | 'whole' | 'branded' | 'supplements' | 'global';
                        setDbFilter(next);
                        if (usdaQuery.trim().length >= 2) {
                          runUnifiedSearch(usdaQuery, next, 1, false);
                        }
                      }}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        dbFilter === f.id
                          ? 'bg-[#2EE58B]/20 text-[#2EE58B] border border-[#2EE58B]/40'
                          : 'bg-[#0A0E0C] text-[#6E8277] border border-white/[0.08] hover:text-[#F1F5F3]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {dbSourceCounts && (
                  <span className="font-mono text-[10px] text-[#6E8277]">
                    {dbSourceCounts.usdaCount} USDA
                    {typeof dbSourceCounts.cnfCount === 'number' && dbSourceCounts.cnfCount > 0
                      ? ` · ${dbSourceCounts.cnfCount} CNF Lab`
                      : ''}
                    {typeof dbSourceCounts.swedenCount === 'number' && dbSourceCounts.swedenCount > 0
                      ? ` · ${dbSourceCounts.swedenCount} SE Lab`
                      : ''}
                    {typeof dbSourceCounts.norwayCount === 'number' && dbSourceCounts.norwayCount > 0
                      ? ` · ${dbSourceCounts.norwayCount} NO Lab`
                      : ''}
                    {typeof dbSourceCounts.dsldCount === 'number' && dbSourceCounts.dsldCount > 0
                      ? ` · ${dbSourceCounts.dsldCount} NIH Suppl`
                      : ''}
                    {typeof dbSourceCounts.fatSecretCount === 'number' && dbSourceCounts.fatSecretCount > 0
                      ? ` · ${dbSourceCounts.fatSecretCount} FatSecret`
                      : ''}
                    {` · ${dbSourceCounts.openFoodFactsCount} Global`}
                    {typeof dbSourceCounts.usOffCount === 'number' && dbSourceCounts.usOffCount > 0
                      ? ` · ${dbSourceCounts.usOffCount} US`
                      : ''}
                    {typeof dbSourceCounts.caOffCount === 'number' && dbSourceCounts.caOffCount > 0
                      ? ` · ${dbSourceCounts.caOffCount} CA`
                      : ''}
                    {typeof dbSourceCounts.ukOffCount === 'number' && dbSourceCounts.ukOffCount > 0
                      ? ` · ${dbSourceCounts.ukOffCount} UK`
                      : ''}
                    {typeof dbSourceCounts.frOffCount === 'number' && dbSourceCounts.frOffCount > 0
                      ? ` · ${dbSourceCounts.frOffCount} EU`
                      : ''}
                    {typeof dbSourceCounts.esOffCount === 'number' && dbSourceCounts.esOffCount > 0
                      ? ` · ${dbSourceCounts.esOffCount} ES`
                      : ''}
                  </span>
                )}
              </div>

              {dbWarning && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  {dbWarning}
                </div>
              )}

              {/* Always-available Deep AI Search banner for ultra-niche / restaurant / specialty items */}
              {usdaQuery.trim().length >= 2 && (
                <button
                  type="button"
                  disabled={deepSearchLoading}
                  onClick={handleDeepAiSearchFromDb}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#2EE58B]/25 bg-[#2EE58B]/[0.06] px-3.5 py-2.5 text-left hover:bg-[#2EE58B]/10 disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2EE58B]">
                      {deepSearchLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {deepSearchLoading
                        ? `Researching "${usdaQuery.trim()}"…`
                        : `Deep AI Search: "${usdaQuery.trim()}"`}
                    </div>
                    <div className="text-[10px] text-[#9BB0A5]">
                      Catches ultra-niche, restaurant, cultural &amp; brand-new foods via live web + USDA verification
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#2EE58B]/20 px-2 py-1 text-[10px] font-semibold text-[#2EE58B]">
                    Run AI
                  </span>
                </button>
              )}

              <div className="space-y-2.5">
                {usdaResults.map((item) => renderResultCard(item))}

                {usdaResults.length >= 10 && dbPage < 20 && !usdaLoading && (
                  <button
                    type="button"
                    onClick={() => runUnifiedSearch(usdaQuery, dbFilter, dbPage + 1, true)}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0A0E0C] py-2 text-xs font-medium text-[#9BB0A5] hover:border-[#2EE58B]/30 hover:text-[#F1F5F3]"
                  >
                    Load More Results (Page {dbPage + 1})
                  </button>
                )}

                {!usdaLoading && !deepSearchLoading && usdaResults.length === 0 && (
                  <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center text-xs text-[#6E8277]">
                    Searches free live nutrition databases simultaneously: USDA FoodData Central, Health Canada CNF (5,690 lab foods), Sweden EuroFIR (2,606 lab foods), Norway Matvaretabellen (2,121 lab foods), NIH DSLD (214K+ supplement labels), and Open Food Facts (Global, US, CA, UK, FR, ES)—plus automatic live web verification for restaurant menus and newer labels.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: BARCODE SCANNER */}
          {tab === 'barcode' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    lookupBarcode(barcodeInput, false);
                  }}
                  className="flex flex-1 gap-2.5 min-w-0 w-full sm:w-auto sm:min-w-[300px]"
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 18))}
                    placeholder="Enter UPC / EAN barcode digits (e.g. 041220576920)"
                    className="min-w-0 flex-1 rounded-xl border border-sky-200/[0.16] bg-[#090E16] px-4 py-3.5 font-mono text-sm sm:text-base tabular-nums text-[#F1F5F9] placeholder:font-sans placeholder:text-[#6C8197]"
                  />
                  <button
                    type="submit"
                    disabled={barcodeLoading}
                    className="rounded-xl bg-gradient-to-r from-[#2EE58B] to-[#14B8A6] px-5 py-3.5 text-sm font-semibold text-[#06130E] hover:brightness-110 disabled:opacity-50 whitespace-nowrap"
                  >
                    {barcodeLoading ? 'Searching...' : 'Look Up'}
                  </button>
                </form>

                {!scannerActive ? (
                  <button
                    type="button"
                    onClick={startScanner}
                    className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#17201C] px-3.5 py-2 text-xs font-medium text-[#F1F5F3] hover:bg-[#1F2C26] whitespace-nowrap"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Scan Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopScanner}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 whitespace-nowrap"
                  >
                    Stop Camera
                  </button>
                )}

                <input
                  ref={barcodeFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleBarcodePhotoUpload}
                  className="hidden"
                />
                <div id="nutriquest-barcode-file-decoder" className="hidden" />
                <button
                  type="button"
                  disabled={barcodePhotoScanning}
                  onClick={() => barcodeFileRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#17201C] px-3 py-2 text-xs font-medium text-[#F1F5F3] hover:bg-[#1F2C26] disabled:opacity-50 whitespace-nowrap"
                >
                  {barcodePhotoScanning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageUp className="h-3.5 w-3.5" />
                  )}
                  Upload Barcode
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopScanner();
                    setTab('ai');
                    setAiMode('label');
                    setError(null);
                    setTimeout(() => fileInputRef.current?.click(), 120);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/10 px-3 py-2 text-xs font-medium text-[#F5A623] hover:bg-[#F5A623]/20 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Snap Label
                </button>
              </div>

              {barcodeInput.length >= 8 && verifyBarcodeCheckDigit(barcodeInput) === false && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                  Check digit looks unusual for a standard UPC/EAN barcode — double-check the last digit if lookup fails.
                </div>
              )}

              {scannerActive && (
                <div className="overflow-hidden rounded-2xl border border-sky-400/35 bg-[#090E16] p-3">
                  <div id="nutriquest-barcode-reader" className="w-full min-h-[280px] sm:min-h-[360px]" />
                  <p className="mt-2.5 text-center text-xs sm:text-sm text-[#9CB0C4]">
                    Center the product barcode inside the frame.
                  </p>
                </div>
              )}

              {barcodeProductHint && !barcodeResult && (
                <button
                  type="button"
                  onClick={() => {
                    const q = barcodeProductHint;
                    setBarcodeProductHint('');
                    setError(null);
                    setTab('usda');
                    setUsdaQuery(q);
                    void runUnifiedSearch(q, 'branded', 1, false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-3 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
                >
                  <Search className="h-4 w-4" />
                  Search Databases for &ldquo;{barcodeProductHint}&rdquo;
                </button>
              )}

              {barcodeCanTryAi && !barcodeResult && barcodeInput.length >= 6 && (
                <button
                  type="button"
                  disabled={barcodeAiLoading}
                  onClick={() => lookupBarcode(barcodeInput, true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#2EE58B]/35 bg-[#2EE58B]/10 px-4 py-3 text-xs font-semibold text-[#2EE58B] hover:bg-[#2EE58B]/20 disabled:opacity-50"
                >
                  {barcodeAiLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Searching web for UPC {barcodeInput}…
                    </>
                  ) : (
                    <>
                      <Globe className="h-4 w-4" />
                      Search Web with AI for Barcode {barcodeInput}
                    </>
                  )}
                </button>
              )}

              {barcodeResult && (
                <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#2EE58B]">
                      Found via {barcodeRegistry} · UPC {barcodeResult.barcode || barcodeInput}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={barcodeRefreshing || barcodeLoading}
                        onClick={() => lookupBarcode(barcodeResult.barcode || barcodeInput, false, true)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2EE58B]/35 bg-[#2EE58B]/10 px-2.5 py-1 text-[11px] font-medium text-[#2EE58B] hover:bg-[#2EE58B]/20 disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3 w-3 ${barcodeRefreshing ? 'animate-spin' : ''}`} />
                        {barcodeRefreshing ? 'Checking Live Box…' : 'Verify Latest Box Macros'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          stopScanner();
                          setTab('ai');
                          setAiMode('label');
                          setError(null);
                          setTimeout(() => fileInputRef.current?.click(), 120);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#F5A623]/35 bg-[#F5A623]/10 px-2.5 py-1 text-[11px] font-medium text-[#F5A623] hover:bg-[#F5A623]/20"
                      >
                        <FileText className="h-3 w-3" />
                        Check Physical Box (Snap Label)
                      </button>
                    </div>
                  </div>

                  {barcodeCandidates.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#0A0E0C] px-2.5 py-2">
                      <span className="text-[10px] font-medium text-[#6E8277] mr-1">
                        Compare Sources:
                      </span>
                      {barcodeCandidates.map((cand) => {
                        const active = cand.id === barcodeResult.id;
                        const shortSource =
                          cand.verifiedBy || cand.dataType || 'Nutrition DB';
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => {
                              setBarcodeResult(cand);
                              setBarcodeRegistry(shortSource);
                              setExpandedIds((prev) => ({ ...prev, [cand.id]: true }));
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors ${
                              active
                                ? 'border-[#2EE58B]/50 bg-[#2EE58B]/15 text-[#F1F5F3] font-semibold'
                                : 'border-white/[0.08] bg-[#111714] text-[#9BB0A5] hover:text-[#F1F5F3]'
                            }`}
                          >
                            <span className="truncate max-w-[150px]">{shortSource}</span>
                            <span className="font-mono text-[10px] text-[#2EE58B] tabular-nums">
                              {cand.calories} kcal
                            </span>
                            {cand.labelDate && (
                              <span
                                className={`font-mono text-[10px] ${
                                  cand.isStaleLabel ? 'text-amber-300' : 'text-emerald-300'
                                }`}
                              >
                                {cand.labelDate.slice(0, 4)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {renderResultCard(barcodeResult)}
                </div>
              )}

              {!scannerActive && !barcodeResult && !barcodeLoading && !barcodeCanTryAi && recentBarcodeFoods.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#9BB0A5]">
                    <History className="h-3.5 w-3.5 text-[#2EE58B]" />
                    Recent Scanned Barcodes
                  </div>
                  <div className="space-y-1.5">
                    {recentBarcodeFoods.slice(0, 4).map((rf) => (
                      <div
                        key={`recent-${rf.barcode || rf.id}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#111714] px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setBarcodeResult(rf);
                            setBarcodeCandidates([rf]);
                            setBarcodeInput(rf.barcode || '');
                            setBarcodeRegistry(rf.verifiedBy || 'Recent Scan');
                            setMultipliers((prev) => ({ ...prev, [rf.id]: 1 }));
                            setMultiplierInputs((prev) => ({ ...prev, [rf.id]: '1' }));
                            setUnitModes((prev) => ({ ...prev, [rf.id]: 'servings' }));
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-medium text-[#F1F5F3]">{rf.name}</div>
                          <div className="font-mono text-[10px] text-[#6E8277] tabular-nums">
                            {rf.calories} kcal · P{Math.round(rf.proteinG)} C{Math.round(rf.carbsG)} F{Math.round(rf.fatG)}
                            {rf.barcode ? ` · ${rf.barcode}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleCommitItems([rf])}
                          className="shrink-0 rounded-md bg-[#2EE58B]/15 border border-[#2EE58B]/30 px-2.5 py-1 text-[10px] font-semibold text-[#2EE58B] hover:bg-[#2EE58B]/25"
                        >
                          + Log
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!scannerActive && !barcodeResult && !barcodeLoading && !barcodeCanTryAi && recentBarcodeFoods.length === 0 && (
                <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center text-xs text-[#6E8277]">
                  Scan live with your camera, upload a barcode photo, or enter UPC/EAN digits to check USDA Branded Foods, NIH DSLD supplements, and Open Food Facts (7 regional mirrors)—plus AI web lookup and Nutrition Label OCR backup.
                </div>
              )}
            </div>
          )}

          {/* TAB: MANUAL */}
          {tab === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="col-span-2 sm:col-span-3">
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Food Name *</label>
                  <input
                    required
                    type="text"
                    autoComplete="off"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="e.g. Homemade Protein Smoothie"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 text-sm text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Serving Label</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={manualServing}
                    onChange={(e) => setManualServing(e.target.value)}
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 text-sm text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Weight (g)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={manualServingGrams}
                    onChange={(e) => setManualServingGrams(sanitizeDecimalInput(e.target.value, 6))}
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <label className="text-xs text-[#9BB0A5]">Calories *</label>
                    <button
                      type="button"
                      onClick={() => {
                        const calc = computeAtwaterCalories(
                          Number(manualPro) || 0,
                          Number(manualCarb) || 0,
                          Number(manualFat) || 0,
                          Number(manualFiber) || 0
                        );
                        setManualCal(String(calc));
                      }}
                      className="text-[10px] font-medium text-[#2EE58B] hover:underline"
                    >
                      4-4-9 calc
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={manualCal}
                    onChange={(e) => setManualCal(sanitizeDecimalInput(e.target.value, 6))}
                    placeholder="Auto from macros"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Protein (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={manualPro}
                    onChange={(e) => setManualPro(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Carbs (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={manualCarb}
                    onChange={(e) => setManualCarb(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Fat (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={manualFat}
                    onChange={(e) => setManualFat(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Fiber (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={manualFiber}
                    onChange={(e) => setManualFiber(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Sugar (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={manualSugar}
                    onChange={(e) => setManualSugar(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Sat Fat (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={manualSatFat}
                    onChange={(e) => setManualSatFat(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Cholesterol (mg)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={manualChol}
                    onChange={(e) => setManualChol(sanitizeDecimalInput(e.target.value, 7))}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Sodium (mg)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={manualMicros.sodiumMg || manualSodium}
                    onChange={(e) => {
                      const v = sanitizeDecimalInput(e.target.value, 7);
                      setManualSodium(v);
                      setManualMicros((prev) => ({ ...prev, sodiumMg: v }));
                    }}
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowManualMicros((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#111714] px-3 py-2 text-xs font-medium text-[#9BB0A5] hover:text-[#F1F5F3]"
              >
                <span>All 24 Micronutrients (Vitamins, Minerals &amp; Omega-3)</span>
                {showManualMicros ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showManualMicros && (
                <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0A0E0C] p-3">
                  {(
                    [
                      { group: 'vitamin', label: 'Vitamins (12)' },
                      { group: 'mineral', label: 'Minerals & Choline (11)' },
                      { group: 'fat', label: 'Essential Fats (1)' },
                    ] as const
                  ).map(({ group, label }) => {
                    const items = MICRONUTRIENT_META.filter((m) => m.group === group);
                    return (
                      <div key={group} className="space-y-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E8277]">
                          {label}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {items.map((m) => (
                            <div key={m.key}>
                              <label className="mb-0.5 block text-[11px] text-[#6E8277]">
                                {m.label} ({m.unit})
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                value={manualMicros[m.key]}
                                onChange={(e) => {
                                  const v = sanitizeDecimalInput(e.target.value, 7);
                                  setManualMicros((prev) => ({ ...prev, [m.key]: v }));
                                  if (m.key === 'sodiumMg') setManualSodium(v);
                                }}
                                placeholder="0"
                                className="w-full rounded-lg border border-white/[0.1] bg-[#111714] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#F1F5F3]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#2EE58B] px-4 py-2.5 text-sm font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50"
              >
                {submitting ? 'Logging...' : 'Save Food Entry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
