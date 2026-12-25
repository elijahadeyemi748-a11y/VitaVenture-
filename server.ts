import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const USDA_API_KEY = process.env.USDA_API_KEY || 'DEMO_KEY';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '10mb' }));

// ---- Helpers for Nutrition Parsing ----
interface Micros {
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

interface SourceCitation {
  title: string;
  url: string;
}

interface ServingOption {
  label: string;
  grams: number;
}

interface UsdaReferenceMatch {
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
  micros: Micros;
}

interface NormalizedFood {
  id: string;
  name: string;
  brand: string;
  barcode: string;
  servingLabel: string;
  servingGrams: number;
  servingOptions?: ServingOption[];
  source: 'usda_search' | 'barcode' | 'ai_text' | 'ai_photo';
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  saturatedFatG: number;
  cholesterolMg: number;
  micros: Micros;
  dataType?: string;
  confidence?: 'high' | 'medium' | 'estimated';
  verifiedBy?: string;
  sources?: SourceCitation[];
  reasoning?: string;
  atwaterCalories?: number;
  labelDate?: string;
  isStaleLabel?: boolean;
  usdaMatch?: UsdaReferenceMatch;
}

// Lightweight in-memory TTL cache to speed up repeat searches/scans & protect USDA rate limits
const cacheMap = new Map<string, { expiresAt: number; value: any }>();
function getCached<T>(key: string): T | null {
  const entry = cacheMap.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cacheMap.delete(key);
    return null;
  }
  return entry.value as T;
}
function setCached(key: string, value: any, ttlMs: number): void {
  if (cacheMap.size > 400) {
    const oldest = cacheMap.keys().next().value;
    if (oldest) cacheMap.delete(oldest);
  }
  cacheMap.set(key, { expiresAt: Date.now() + ttlMs, value });
}

function emptyMicros(): Micros {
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

function round1(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

function computeAtwater(proteinG: number, carbsG: number, fatG: number, fiberG = 0): number {
  // Net digestible carbs ~ 4 kcal/g, soluble/insoluble fiber averages ~ 2 kcal/g
  const netCarbs = Math.max(0, carbsG - Math.min(carbsG, fiberG));
  const fiberKcal = Math.min(carbsG, fiberG) * 2;
  return Math.round(Math.max(0, proteinG * 4 + netCarbs * 4 + fiberKcal + fatG * 9));
}

function extractUsdaCalories(foodNutrients: any[], scale = 1): number {
  if (!Array.isArray(foodNutrients)) return 0;
  const pick = (predicate: (n: any, num: string, id: string, nm: string, unit: string) => boolean) => {
    for (const n of foodNutrients) {
      const num = String(n.nutrientNumber ?? n.nutrient?.number ?? '');
      const id = String(n.nutrientId ?? n.nutrient?.id ?? '');
      const nm = String(n.nutrientName ?? n.nutrient?.name ?? '').toLowerCase();
      const unit = String(n.unitName ?? n.nutrient?.unitName ?? '').toLowerCase();
      const val = Number(n.value ?? n.amount ?? NaN);
      if (!Number.isFinite(val) || val < 0) continue;
      if (predicate(n, num, id, nm, unit)) return val;
    }
    return null;
  };

  // Strictly prefer KCAL (208/1008) over kJ (268/1062) to avoid 4.18x calorie errors
  const kcalDirect = pick((_n, num, id, _nm, unit) => (num === '208' || id === '1008') && (unit === '' || unit === 'kcal'));
  if (kcalDirect !== null) return Math.round(kcalDirect * scale);

  const atwaterGeneral = pick((_n, num, id, nm, unit) => (num === '957' || id === '2047' || nm.includes('atwater general')) && unit !== 'kj');
  if (atwaterGeneral !== null) return Math.round(atwaterGeneral * scale);

  const atwaterSpecific = pick((_n, num, id, nm, unit) => (num === '958' || id === '2048' || nm.includes('atwater specific')) && unit !== 'kj');
  if (atwaterSpecific !== null) return Math.round(atwaterSpecific * scale);

  const energyKcalByName = pick((_n, _num, _id, nm, unit) => nm.startsWith('energy') && unit === 'kcal');
  if (energyKcalByName !== null) return Math.round(energyKcalByName * scale);

  const kjVal = pick((_n, num, id, nm, unit) => num === '268' || id === '1062' || (nm.startsWith('energy') && unit === 'kj'));
  if (kjVal !== null) return Math.round((kjVal / 4.184) * scale);

  return 0;
}

function extractUsdaNutrient(
  foodNutrients: any[],
  numbers: string[],
  names: string[],
  factor = 1,
  decimals: 1 | 2 = 1
): number {
  if (!Array.isArray(foodNutrients)) return 0;
  const rnd = decimals === 2 ? round2 : round1;
  // Pass 1: exact USDA nutrient number or ID match (avoids IU entries shadowing UG/mcg entries)
  for (const n of foodNutrients) {
    const num = String(n.nutrientNumber ?? n.nutrient?.number ?? '');
    const id = String(n.nutrientId ?? n.nutrient?.id ?? '');
    const val = Number(n.value ?? n.amount ?? 0);
    if (!Number.isFinite(val) || val < 0) continue;
    if (numbers.includes(num) || numbers.includes(id)) {
      return rnd(val * factor);
    }
  }
  // Pass 2: fallback by nutrient name prefix (skip IU entries when caller expects mass units)
  for (const n of foodNutrients) {
    const nm = String(n.nutrientName ?? n.nutrient?.name ?? '').toLowerCase();
    const unit = String(n.unitName ?? n.nutrient?.unitName ?? '').toLowerCase();
    const val = Number(n.value ?? n.amount ?? 0);
    if (!Number.isFinite(val) || val < 0) continue;
    if (unit === 'iu' && !names.some((t) => t.includes('iu'))) continue;
    if (names.some((target) => nm === target || nm.startsWith(target))) {
      return rnd(val * factor);
    }
  }
  return 0;
}

function normalizeServingGrams(size: number, unit: string): { grams: number; unitOut: 'g' | 'ml' } | null {
  if (!Number.isFinite(size) || size <= 0) return null;
  const u = unit.trim().toLowerCase();
  let grams = 0;
  let unitOut: 'g' | 'ml' = 'g';
  if (u === 'g' || u === 'grm' || u === 'gram' || u === 'grams') {
    grams = size;
  } else if (u === 'ml' || u === 'mlt' || u === 'milliliter' || u === 'milliliters') {
    grams = size;
    unitOut = 'ml';
  } else if (u === 'oz' || u === 'onz' || u === 'ounce' || u === 'ounces') {
    grams = size * 28.3495;
  } else if (u === 'fl oz' || u === 'floz' || u === 'fluid ounce' || u === 'fluid ounces') {
    grams = size * 29.5735;
    unitOut = 'ml';
  } else if (u === 'lb' || u === 'lbs') {
    grams = size * 453.592;
  } else if (u === 'kg') {
    grams = size * 1000;
  } else {
    return null;
  }
  if (grams < 1 || grams > 2000) return null;
  return { grams: round1(grams), unitOut };
}

function buildServingOptions(primaryLabel: string, primaryGrams: number, foodMeasures?: any[]): ServingOption[] {
  const opts: ServingOption[] = [];
  const seen = new Set<string>();
  const add = (label: string, grams: number) => {
    const g = round1(grams);
    if (g < 1 || g > 2000) return;
    const key = `${Math.round(g)}:${label.toLowerCase().slice(0, 20)}`;
    if (seen.has(key)) return;
    seen.add(key);
    opts.push({ label: label.slice(0, 60), grams: g });
  };
  add(primaryLabel, primaryGrams);
  if (Array.isArray(foodMeasures)) {
    for (const m of foodMeasures.slice(0, 5)) {
      const gw = Number(m?.gramWeight);
      if (gw >= 1 && gw <= 2000) {
        const txt = String(m.disseminationText || m.modifier || '1 measure').trim();
        add(`${txt} (${round1(gw)}g)`, gw);
      }
    }
  }
  add('100 g', 100);
  add('1 oz (28g)', 28.3);
  return opts.slice(0, 5);
}

const ROLLING_STALE_WINDOW_MS = 365 * 86400 * 1000;

function parseLabelTimestamp(raw: any): { isoDate?: string; ts: number; isStale: boolean } {
  if (!raw) return { ts: 0, isStale: true };
  let ts = 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    ts = raw > 1e12 ? raw : raw * 1000;
  } else {
    const parsed = Date.parse(String(raw));
    if (Number.isFinite(parsed)) ts = parsed;
  }
  if (!ts || ts <= 0) return { ts: 0, isStale: true };
  const isoDate = new Date(ts).toISOString().slice(0, 10);
  return { isoDate, ts, isStale: ts < Date.now() - ROLLING_STALE_WINDOW_MS };
}

function getUsdaTimestamp(food: any): { isoDate?: string; ts: number; isStale: boolean } {
  const candidates = [food?.modifiedDate, food?.availableDate, food?.publicationDate];
  let best: { isoDate?: string; ts: number; isStale: boolean } = { ts: 0, isStale: true };
  for (const c of candidates) {
    const info = parseLabelTimestamp(c);
    if (info.ts > best.ts) best = info;
  }
  return best;
}

function mapUsdaFood(food: any, forcedSource: 'usda_search' | 'barcode' = 'usda_search'): NormalizedFood {
  const nutrients = food.foodNutrients || [];
  const labelNutrients = food.labelNutrients || null;
  let servingGrams = 100;
  let servingLabel = '100 g';

  const declaredSize = Number(food.servingSize);
  const declaredUnit = String(food.servingSizeUnit || '');
  const normalizedDeclared = normalizeServingGrams(declaredSize, declaredUnit);
  if (normalizedDeclared) {
    servingGrams = normalizedDeclared.grams;
    const suffix = normalizedDeclared.unitOut === 'ml' ? 'ml' : 'g';
    servingLabel = food.householdServingFullText
      ? `${String(food.householdServingFullText).trim()} (${servingGrams}${suffix})`
      : `${servingGrams} ${suffix}`;
  } else if (Array.isArray(food.foodMeasures) && food.foodMeasures.length > 0) {
    const first = food.foodMeasures.find((m: any) => Number(m.gramWeight) > 0);
    if (first) {
      servingGrams = round1(Number(first.gramWeight));
      servingLabel = `${first.disseminationText || '1 serving'} (${servingGrams}g)`;
    }
  }

  const labelVal = (key: string): number | null => {
    const raw = labelNutrients?.[key]?.value;
    return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? round1(raw) : null;
  };

  // Note: FDC search endpoint returns nutrient values per 100g/100ml; detail endpoint also provides exact box labelNutrients.
  const scale = servingGrams / 100;
  const proteinG = labelVal('protein') ?? extractUsdaNutrient(nutrients, ['203', '1003'], ['protein'], scale);
  const carbsG = labelVal('carbohydrates') ?? extractUsdaNutrient(nutrients, ['205', '1005'], ['carbohydrate, by difference', 'carbohydrate'], scale);
  const fatG = labelVal('fat') ?? extractUsdaNutrient(nutrients, ['204', '1004'], ['total lipid (fat)', 'total lipid'], scale);
  const fiberG = labelVal('fiber') ?? extractUsdaNutrient(nutrients, ['291', '1079'], ['fiber, total dietary'], scale);
  const labelCal = labelVal('calories');
  const rawCalories = labelCal !== null ? Math.round(labelCal) : extractUsdaCalories(nutrients, scale);
  const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
  const calories = rawCalories > 0 ? rawCalories : atwaterCalories;

  // Vitamin A: prefer RAE mcg (320/1106), fallback IU (318/1104) * 0.3
  const vitAMcg =
    extractUsdaNutrient(nutrients, ['320', '1106'], ['vitamin a, rae'], scale) ||
    extractUsdaNutrient(nutrients, ['318', '1104'], ['vitamin a, iu'], scale * 0.3);
  // Vitamin D: prefer mcg (328/1114), fallback IU (324/1110) * 0.025
  const vitDMcg =
    labelVal('vitaminD') ??
    (extractUsdaNutrient(nutrients, ['328', '1114'], ['vitamin d (d2 + d3)'], scale) ||
      extractUsdaNutrient(nutrients, ['324', '1110'], ['vitamin d (iu)', 'vitamin d, iu'], scale * 0.025));

  const dateInfo = getUsdaTimestamp(food);

  return {
    id: `usda-${food.fdcId}`,
    name: String(food.description || 'Unknown Food').trim().slice(0, 160),
    brand: String(food.brandOwner || food.brandName || food.foodCategory || '').trim().slice(0, 120),
    barcode: String(food.gtinUpc || '').trim().slice(0, 40),
    servingLabel: servingLabel.slice(0, 80),
    servingGrams,
    servingOptions: buildServingOptions(servingLabel, servingGrams, food.foodMeasures),
    source: forcedSource,
    dataType: String(food.dataType || ''),
    labelDate: dateInfo.isoDate,
    isStaleLabel: forcedSource === 'barcode' ? dateInfo.isStale : false,
    calories,
    atwaterCalories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    sugarG: labelVal('sugars') ?? extractUsdaNutrient(nutrients, ['269', '2000', '1063'], ['total sugars', 'sugars, total'], scale),
    saturatedFatG: labelVal('saturatedFat') ?? extractUsdaNutrient(nutrients, ['606', '1258'], ['fatty acids, total saturated'], scale),
    cholesterolMg: labelVal('cholesterol') ?? extractUsdaNutrient(nutrients, ['601', '1253'], ['cholesterol'], scale),
    micros: {
      sodiumMg: labelVal('sodium') ?? extractUsdaNutrient(nutrients, ['307', '1093'], ['sodium, na'], scale),
      potassiumMg: labelVal('potassium') ?? extractUsdaNutrient(nutrients, ['306', '1092'], ['potassium, k'], scale),
      calciumMg: labelVal('calcium') ?? extractUsdaNutrient(nutrients, ['301', '1087'], ['calcium, ca'], scale),
      ironMg: labelVal('iron') ?? extractUsdaNutrient(nutrients, ['303', '1089'], ['iron, fe'], scale),
      vitaminAMcg: vitAMcg,
      vitaminCMg: extractUsdaNutrient(nutrients, ['401', '1162'], ['vitamin c, total ascorbic acid'], scale),
      vitaminDMcg: vitDMcg,
      vitaminEMg: extractUsdaNutrient(nutrients, ['323', '1109'], ['vitamin e (alpha-tocopherol)', 'vitamin e'], scale),
      vitaminKMcg: extractUsdaNutrient(nutrients, ['430', '1185'], ['vitamin k (phylloquinone)', 'vitamin k'], scale),
      thiaminMg: extractUsdaNutrient(nutrients, ['404', '1165'], ['thiamin'], scale, 2),
      riboflavinMg: extractUsdaNutrient(nutrients, ['405', '1166'], ['riboflavin'], scale, 2),
      niacinMg: extractUsdaNutrient(nutrients, ['406', '1167'], ['niacin'], scale, 2),
      pantothenicMg: extractUsdaNutrient(nutrients, ['410', '1170'], ['pantothenic acid'], scale, 2),
      vitaminB6Mg: extractUsdaNutrient(nutrients, ['415', '1175'], ['vitamin b-6'], scale, 2),
      folateMcg: extractUsdaNutrient(nutrients, ['417', '1177', '435', '1190'], ['folate, total', 'folate, dfe'], scale),
      vitaminB12Mcg: extractUsdaNutrient(nutrients, ['418', '1178'], ['vitamin b-12'], scale, 2),
      cholineMg: extractUsdaNutrient(nutrients, ['421', '1180'], ['choline, total'], scale),
      magnesiumMg: extractUsdaNutrient(nutrients, ['304', '1090'], ['magnesium, mg'], scale),
      phosphorusMg: extractUsdaNutrient(nutrients, ['305', '1091'], ['phosphorus, p'], scale),
      zincMg: extractUsdaNutrient(nutrients, ['309', '1095'], ['zinc, zn'], scale, 2),
      copperMg: extractUsdaNutrient(nutrients, ['312', '1098'], ['copper, cu'], scale, 2),
      manganeseMg: extractUsdaNutrient(nutrients, ['315', '1101'], ['manganese, mn'], scale, 2),
      seleniumMcg: extractUsdaNutrient(nutrients, ['317', '1103'], ['selenium, se'], scale),
      omega3G: round2(
        extractUsdaNutrient(nutrients, ['851', '1404'], ['pufa 18:3 n-3', '18:3 n-3'], scale, 2) +
          extractUsdaNutrient(nutrients, ['629', '1278'], ['pufa 20:5 n-3', '20:5 n-3'], scale, 2) +
          extractUsdaNutrient(nutrients, ['621', '1272'], ['pufa 22:6 n-3', '22:6 n-3'], scale, 2) +
          extractUsdaNutrient(nutrients, ['631', '1280'], ['pufa 22:5 n-3', '22:5 n-3'], scale, 2)
      ),
    },
  };
}

function cleanOffBrands(brands: any): string {
  if (Array.isArray(brands)) {
    return brands
      .map((b) => String(b || '').replace(/^[a-z]{2}:/i, '').trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(', ')
      .slice(0, 120);
  }
  return String(brands || '')
    .replace(/^[a-z]{2}:/i, '')
    .trim()
    .slice(0, 120);
}

function parseGramsFromServingText(servingText: string): number | null {
  if (!servingText) return null;
  const match = servingText.match(/(\d+(?:\.\d+)?)\s*(g|ml|oz|fl\s*oz)\b/i);
  if (!match) return null;
  const num = Number(match[1]);
  const unit = match[2].toLowerCase().replace(/\s+/g, ' ');
  const parsed = normalizeServingGrams(num, unit);
  return parsed ? parsed.grams : null;
}

function mapOpenFoodFactsProduct(product: any, barcode: string): NormalizedFood {
  const n = product.nutriments || {};
  const servingText = String(product.serving_size || '').trim();
  const servingQuantity = Number(product.serving_quantity);
  const servingGrams =
    servingQuantity >= 1 && servingQuantity <= 2000
      ? round1(servingQuantity)
      : parseGramsFromServingText(servingText) || 100;
  const servingLabel = servingText ? servingText.slice(0, 80) : `${servingGrams} g`;
  const factor = servingGrams / 100;

  // Prefer explicit per-serving values when printed on packaging, fallback to scaled per-100g
  const val = (key: string, mult = 1, decimals: 1 | 2 = 1) => {
    const rnd = decimals === 2 ? round2 : round1;
    const servingRaw = Number(n[`${key}_serving`]);
    if (servingGrams !== 100 && Number.isFinite(servingRaw) && servingRaw >= 0) {
      return rnd(servingRaw * mult);
    }
    const raw = Number(n[`${key}_100g`]);
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return rnd(raw * factor * mult);
  };

  const proteinG = val('proteins');
  const carbsG = val('carbohydrates');
  const fatG = val('fat');
  const fiberG = val('fiber');
  const kcalServing = Number(n['energy-kcal_serving']);
  const kcalDirect = Number(n['energy-kcal_100g']);
  const kjDirect = Number(n['energy-kj_100g']);
  const energyFallback = Number(n['energy_100g']);
  const rawCal = Math.round(
    servingGrams !== 100 && Number.isFinite(kcalServing) && kcalServing > 0
      ? kcalServing
      : kcalDirect > 0
      ? kcalDirect * factor
      : kjDirect > 0
      ? (kjDirect * factor) / 4.184
      : energyFallback > 0
      ? // In OFF, energy_100g is in kJ; guard against mislabeled kcal values (> 0 and tiny)
        (energyFallback * factor) / 4.184
      : 0
  );
  const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
  const sodiumFromField = val('sodium', 1000);
  const sodiumFromSalt = val('salt', 393.4);
  const dateInfo = parseLabelTimestamp(product.last_modified_t || product.created_t);

  return {
    id: `off-${barcode}`,
    name: String(product.product_name || product.product_name_en || 'Scanned Product').trim().slice(0, 160),
    brand: cleanOffBrands(product.brands),
    barcode,
    servingLabel,
    servingGrams,
    servingOptions: buildServingOptions(servingLabel, servingGrams),
    source: 'barcode',
    dataType: 'OpenFoodFacts',
    labelDate: dateInfo.isoDate,
    isStaleLabel: dateInfo.isStale,
    calories: rawCal > 0 ? rawCal : atwaterCalories,
    atwaterCalories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    sugarG: val('sugars'),
    saturatedFatG: val('saturated-fat'),
    cholesterolMg: val('cholesterol', 1000),
    micros: {
      sodiumMg: sodiumFromField > 0 ? sodiumFromField : sodiumFromSalt,
      potassiumMg: val('potassium', 1000),
      calciumMg: val('calcium', 1000),
      ironMg: val('iron', 1000),
      vitaminAMcg: val('vitamin-a', 1_000_000),
      vitaminCMg: val('vitamin-c', 1000),
      vitaminDMcg: val('vitamin-d', 1_000_000),
      vitaminEMg: val('vitamin-e', 1000),
      vitaminKMcg: val('vitamin-k', 1_000_000),
      thiaminMg: val('vitamin-b1', 1000, 2),
      riboflavinMg: val('vitamin-b2', 1000, 2),
      niacinMg: val('vitamin-pp', 1000, 2) || val('niacin', 1000, 2),
      pantothenicMg: val('pantothenic-acid', 1000, 2),
      vitaminB6Mg: val('vitamin-b6', 1000, 2),
      folateMcg: val('vitamin-b9', 1_000_000),
      vitaminB12Mcg: val('vitamin-b12', 1_000_000, 2),
      cholineMg: val('choline', 1000),
      magnesiumMg: val('magnesium', 1000),
      phosphorusMg: val('phosphorus', 1000),
      zincMg: val('zinc', 1000, 2),
      copperMg: val('copper', 1000, 2),
      manganeseMg: val('manganese', 1000, 2),
      seleniumMcg: val('selenium', 1_000_000),
      omega3G: val('omega-3-fat', 1, 2),
    },
  };
}

// ---- Helper: extract url_citation annotations from Interactions API steps ----
function extractCitations(steps: any[] | undefined): SourceCitation[] {
  const seen = new Set<string>();
  const out: SourceCitation[] = [];
  for (const step of steps ?? []) {
    if (step?.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block?.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann?.type === 'url_citation' && typeof ann.url === 'string' && ann.url.startsWith('http')) {
              if (!seen.has(ann.url)) {
                seen.add(ann.url);
                out.push({
                  url: ann.url,
                  title: String(ann.title || new URL(ann.url).hostname).slice(0, 80),
                });
              }
            }
          }
        }
      }
    }
  }
  return out.slice(0, 6);
}

// ---- Helper: expand compressed UPC-E (6/7/8 digits) into UPC-A (12 digits) ----
function expandUpcEToUpcA(code: string): string | null {
  let digits = code;
  if (digits.length === 8 && (digits.startsWith('0') || digits.startsWith('1'))) {
    digits = digits.slice(1, 7);
  } else if (digits.length === 7) {
    digits = digits.slice(0, 6);
  } else if (digits.length !== 6) {
    return null;
  }
  const [d1, d2, d3, d4, d5, d6] = digits.split('');
  const numberSystem = code.length === 8 && code.startsWith('1') ? '1' : '0';
  let body = '';
  if (d6 === '0' || d6 === '1' || d6 === '2') {
    body = `${numberSystem}${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  } else if (d6 === '3') {
    body = `${numberSystem}${d1}${d2}${d3}00000${d4}${d5}`;
  } else if (d6 === '4') {
    body = `${numberSystem}${d1}${d2}${d3}${d4}00000${d5}`;
  } else {
    body = `${numberSystem}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  }
  if (body.length !== 11) return null;
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += Number(body[i]) * (i % 2 === 0 ? 3 : 1);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${body}${check}`;
}

// ---- Helper: generate UPC-A / EAN-13 / UPC-E zero-padding variants ----
function getBarcodeVariants(rawCode: string): string[] {
  const variants = new Set<string>([rawCode]);
  const upcA = expandUpcEToUpcA(rawCode);
  if (upcA) {
    variants.add(upcA);
    variants.add(`0${upcA}`);
  }
  if (rawCode.length === 12) variants.add(`0${rawCode}`);
  if (rawCode.length === 11) variants.add(`0${rawCode}`).add(`00${rawCode}`);
  if (rawCode.length === 13 && rawCode.startsWith('0')) variants.add(rawCode.slice(1));
  if (rawCode.length === 14 && rawCode.startsWith('0')) {
    variants.add(rawCode.slice(1));
    if (rawCode.startsWith('00')) variants.add(rawCode.slice(2));
  }
  return Array.from(variants);
}

// ---- Helper: normalize food compound terms so USDA matches "ultra-filtered" etc. ----
const COMPOUND_FOOD_TERMS: Array<[RegExp, string]> = [
  [/\bultrafiltered\b/gi, 'ultra-filtered'],
  [/\bultra filtered\b/gi, 'ultra-filtered'],
  [/\bnonfat\b/gi, 'non-fat'],
  [/\blowfat\b/gi, 'low-fat'],
  [/\bfatfree\b/gi, 'fat-free'],
  [/\bsugarfree\b/gi, 'sugar-free'],
  [/\blactosefree\b/gi, 'lactose-free'],
  [/\bglutenfree\b/gi, 'gluten-free'],
  [/\bdairyfree\b/gi, 'dairy-free'],
  [/\bplantbased\b/gi, 'plant-based'],
  [/\bwholewheat\b/gi, 'whole wheat'],
  [/\bwholegrain\b/gi, 'whole grain'],
  [/\bmultigrain\b/gi, 'multi-grain'],
  [/\bgrassfed\b/gi, 'grass-fed'],
  [/\bfreerange\b/gi, 'free-range'],
  [/\bhighprotein\b/gi, 'high protein'],
  [/\bpreworkout\b/gi, 'pre-workout'],
  [/\bpostworkout\b/gi, 'post-workout'],
];

function expandFoodSearchQueries(rawQuery: string): string[] {
  const clean = rawQuery.trim().replace(/\s+/g, ' ');
  const variants = new Set<string>([clean]);
  let alt = clean;
  for (const [pattern, replacement] of COMPOUND_FOOD_TERMS) {
    alt = alt.replace(pattern, replacement);
  }
  if (alt.toLowerCase() !== clean.toLowerCase()) {
    variants.add(alt);
    // Also add space-separated variant for hyphenated compounds (e.g. "ultra filtered")
    variants.add(alt.replace(/-/g, ' '));
  }
  // If user typed hyphenated term, also add unhyphenated form for OpenFoodFacts/USDA
  if (clean.includes('-')) {
    variants.add(clean.replace(/-/g, ''));
    variants.add(clean.replace(/-/g, ' '));
  }
  // Common food synonym / format expansions (matches Cronometer & MacroFactor whole-food phrasing)
  const lower = clean.toLowerCase();
  if (lower.includes('greek yogurt')) variants.add(clean.replace(/greek yogurt/gi, 'yogurt greek'));
  if (lower.includes('chicken breast')) variants.add(clean.replace(/chicken breast/gi, 'chicken breast raw'));
  if (lower.includes('ground beef')) variants.add(clean.replace(/ground beef/gi, 'beef ground'));
  if (lower.includes('whey')) variants.add(clean.replace(/whey/gi, 'whey protein'));
  if (lower === 'oats') variants.add('oatmeal rolled oats');
  if (lower === 'eggs' || lower === 'egg') variants.add('egg whole raw');
  if (lower.includes('coke') && !lower.includes('coca')) variants.add(clean.replace(/coke/gi, 'coca-cola'));
  if (lower.includes('avocado')) variants.add('avocados raw');
  if (lower.includes('banana')) variants.add('bananas raw');
  if (lower.includes('salmon')) variants.add('salmon atlantic');
  if (lower.includes('steak')) variants.add('beef steak');
  return Array.from(variants).slice(0, 4);
}

const FOOD_STOP_WORDS = new Set([
  'with', 'and', 'the', 'for', 'from', 'of', 'in', 'a', 'an', 'to', 'on', 'at', 'by',
  'cup', 'cups', 'tbsp', 'tsp', 'oz', 'ounce', 'ounces', 'fl', 'gram', 'grams', 'kg', 'ml', 'lb', 'lbs',
  'plate', 'bowl', 'serving', 'servings', 'slice', 'slices', 'piece', 'pieces', 'scoop', 'scoops',
  'small', 'medium', 'large', 'big', 'one', 'two', 'three', 'some', 'my', 'fresh', 'style',
]);

const DERIVATIVE_FOOD_PENALTY_WORDS = [
  'dry mix', 'pudding', 'custard', 'rennin', 'seasoning', 'crackers', 'cracker',
  'spice', 'flavoring', 'packet', 'bouillon', 'frosting', 'cake mix',
];

function normalizeForMatch(input: string): string {
  return input
    .toLowerCase()
    .replace(/ultra[\s-]+filtered/g, 'ultrafiltered')
    .replace(/non[\s-]+fat/g, 'nonfat')
    .replace(/low[\s-]+fat/g, 'lowfat')
    .replace(/fat[\s-]+free/g, 'fatfree')
    .replace(/sugar[\s-]+free/g, 'sugarfree')
    .replace(/lactose[\s-]+free/g, 'lactosefree')
    .replace(/gluten[\s-]+free/g, 'glutenfree')
    .replace(/dairy[\s-]+free/g, 'dairyfree')
    .replace(/plant[\s-]+based/g, 'plantbased')
    .replace(/multi[\s-]+grain/g, 'multigrain')
    .replace(/whole[\s-]+wheat/g, 'wholewheat')
    .replace(/whole[\s-]+grain/g, 'wholegrain')
    .replace(/grass[\s-]+fed/g, 'grassfed')
    .replace(/partly[\s-]+skimmed/g, 'reduced fat 2% milk')
    .replace(/[^a-z0-9%\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getDistinctiveTokens(query: string): string[] {
  const normalized = normalizeForMatch(query);
  return Array.from(
    new Set(
      normalized
        .split(' ')
        .filter((t) => {
          if (!t) return false;
          if (/^\d+%$/.test(t)) return true; // Keep 2%, 1%, 0%
          if (/^\d+(\.\d+)?$/.test(t)) return false; // Skip raw quantities like "1", "200"
          if (FOOD_STOP_WORDS.has(t)) return false;
          return t.length >= 2;
        })
    )
  );
}

function evaluateFoodRelevance(food: NormalizedFood, query: string): {
  coverage: number;
  matchedCount: number;
  totalTokens: number;
  hasDerivativePenalty: boolean;
  score: number;
} {
  const qNorm = normalizeForMatch(query);
  const nameNorm = normalizeForMatch(food.name);
  const brandNorm = normalizeForMatch(food.brand || '');
  const hayNorm = `${nameNorm} ${brandNorm}`.trim();
  const tokens = getDistinctiveTokens(query);

  let score = 0;
  if (nameNorm === qNorm) score += 160;
  else if (nameNorm.startsWith(qNorm)) score += 90;
  else if (nameNorm.includes(qNorm)) score += 60;
  else if (hayNorm.includes(qNorm)) score += 40;

  let matchedCount = 0;
  let nameMatchedCount = 0;
  for (const t of tokens) {
    const inName =
      /^\d+%$/.test(t)
        ? new RegExp(`(^|\\s)${t.replace('%', '\\%')}(\\s|$)`).test(nameNorm)
        : nameNorm.includes(t);
    const inHay =
      /^\d+%$/.test(t)
        ? new RegExp(`(^|\\s)${t.replace('%', '\\%')}(\\s|$)`).test(hayNorm)
        : hayNorm.includes(t);
    if (inName) {
      matchedCount++;
      nameMatchedCount++;
      score += /^\d+%$/.test(t) ? 28 : 26;
    } else if (inHay) {
      matchedCount++;
      score += 18;
    } else {
      // Heavy penalty when distinctive query word (e.g. "jollof", "ultrafiltered") is missing
      score -= /^\d+%$/.test(t) ? 30 : 48;
    }
  }

  const coverage = tokens.length > 0 ? matchedCount / tokens.length : 1;
  if (tokens.length > 0 && matchedCount === tokens.length) score += 55;
  if (tokens.length > 0 && nameMatchedCount === tokens.length) score += 35;

  // Penalize derivative desserts/mixes/seasonings when user didn't ask for them
  let hasDerivativePenalty = false;
  for (const bad of DERIVATIVE_FOOD_PENALTY_WORDS) {
    if (hayNorm.includes(bad) && !qNorm.includes(bad)) {
      hasDerivativePenalty = true;
      score -= 55;
    }
  }
  if (/\bmix\b/.test(nameNorm) && !/\bmix\b/.test(qNorm)) {
    hasDerivativePenalty = true;
    score -= 35;
  }

  // Penalize unrequested flavored variants (e.g. matching chocolate milk to plain 2% ultrafiltered milk)
  const FLAVOR_WORDS = ['chocolate', 'strawberry', 'vanilla', 'mocha', 'caramel', 'blueberry', 'mango', 'peach'];
  for (const flavor of FLAVOR_WORDS) {
    if (nameNorm.includes(flavor) && !qNorm.includes(flavor)) {
      hasDerivativePenalty = true;
      score -= 40;
    }
  }

  // Reward lab-measured whole foods & verified label sources when candidate matches query tokens
  if (coverage >= 0.99 && !hasDerivativePenalty) {
    if (food.dataType === 'Foundation') score += 22;
    else if (food.dataType === 'Canadian Nutrient File (Lab)') score += 20;
    else if (food.dataType === 'EuroFIR Lab (Sweden)') score += 20;
    else if (food.dataType === 'Nordic Lab (Norway)') score += 20;
    else if (food.dataType === 'SR Legacy') score += 18;
    else if (food.dataType === 'Survey (FNDDS)') score += 12;
    else if (food.dataType === 'NIH DSLD Supplement') score += 10;
    else if (food.dataType === 'FatSecret Verified') score += 10;
    else if (food.dataType === 'Branded') score += 8;
    else if (food.dataType === 'OpenFoodFacts') score += 6;
  }

  if (food.calories > 0) score += 6;
  const microCount = Object.values(food.micros || {}).filter((v) => v > 0).length;
  score += Math.min(8, microCount);

  return {
    coverage,
    matchedCount,
    totalTokens: tokens.length,
    hasDerivativePenalty,
    score,
  };
}

// ---- Helper: query USDA FoodData Central ----
async function queryUsdaSearch(
  query: string,
  dataTypes: string[],
  pageSize = 20,
  pageNumber = 1,
  timeoutMs = 8000
): Promise<{ foods: NormalizedFood[]; totalHits: number; warning?: string }> {
  const cacheKey = `usda:${query.toLowerCase().trim()}|${dataTypes.join(',')}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number; warning?: string }>(cacheKey);
  if (cached) return cached;

  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(USDA_API_KEY)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: query.slice(0, 120),
        dataType: dataTypes,
        pageSize,
        pageNumber,
      }),
    });

    if (!response.ok) {
      const isKeyIssue =
        USDA_API_KEY === 'DEMO_KEY' ||
        response.status === 400 ||
        response.status === 403 ||
        response.status === 429;
      return {
        foods: [],
        totalHits: 0,
        warning: isKeyIssue
          ? 'USDA DEMO_KEY is rate-limited right now. Showing OpenFoodFacts global results — add a free USDA_API_KEY in Settings > Secrets for direct USDA priority, or use Deep AI Search.'
          : 'USDA FoodData Central is temporarily unavailable.',
      };
    }

    const data: any = await response.json();
    const foods: NormalizedFood[] = Array.isArray(data.foods)
      ? data.foods.slice(0, pageSize).map((f: any) => ({
          ...mapUsdaFood(f, 'usda_search'),
          confidence: 'high' as const,
          verifiedBy: `USDA ${f.dataType || 'FDC'}`,
        }))
      : [];
    const result = { foods, totalHits: Number(data.totalHits) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    return {
      foods: [],
      totalHits: 0,
      warning: 'USDA FoodData Central timed out — showing OpenFoodFacts results.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: Fast USDA Reference Cross-Check for AI-analyzed items (strict exactness) ----
async function findUsdaReferenceForItem(
  itemName: string,
  brand: string,
  servingGrams: number
): Promise<UsdaReferenceMatch | undefined> {
  if (!itemName || itemName.length < 2 || servingGrams <= 0) return undefined;
  const baseTerm = brand ? `${brand} ${itemName}` : itemName;
  const variants = expandFoodSearchQueries(baseTerm);
  const queryTerm = variants[variants.length > 1 ? 1 : 0];
  try {
    const dataTypes = brand
      ? ['Branded', 'Foundation', 'SR Legacy', 'Survey (FNDDS)']
      : ['Foundation', 'SR Legacy', 'Survey (FNDDS)', 'Branded'];
    const outcome = await queryUsdaSearch(
      queryTerm,
      dataTypes,
      10,
      1,
      4000
    );
    if (outcome.foods.length === 0) return undefined;
    const ranked = outcome.foods
      .map((food) => ({ food, rel: evaluateFoodRelevance(food, baseTerm) }))
      .filter((r) => r.rel.coverage >= 0.85 && !r.rel.hasDerivativePenalty && r.rel.score > 20)
      .sort((a, b) => b.rel.score - a.rel.score);

    const best = ranked[0]?.food;
    if (!best || best.servingGrams <= 0) return undefined;

    const factor = servingGrams / best.servingGrams;
    const s = (v: number) => round1((v || 0) * factor);
    const s2 = (v: number) => round2((v || 0) * factor);
    return {
      fdcId: best.id.replace(/^usda-/, ''),
      name: best.name,
      dataType: best.dataType || 'USDA',
      calories: Math.round((best.calories || 0) * factor),
      proteinG: s(best.proteinG),
      carbsG: s(best.carbsG),
      fatG: s(best.fatG),
      fiberG: s(best.fiberG),
      sugarG: s(best.sugarG),
      saturatedFatG: s(best.saturatedFatG),
      cholesterolMg: s(best.cholesterolMg),
      micros: {
        sodiumMg: s(best.micros.sodiumMg),
        potassiumMg: s(best.micros.potassiumMg),
        calciumMg: s(best.micros.calciumMg),
        ironMg: s(best.micros.ironMg),
        vitaminAMcg: s(best.micros.vitaminAMcg),
        vitaminCMg: s(best.micros.vitaminCMg),
        vitaminDMcg: s(best.micros.vitaminDMcg),
        vitaminEMg: s(best.micros.vitaminEMg),
        vitaminKMcg: s(best.micros.vitaminKMcg),
        thiaminMg: s2(best.micros.thiaminMg),
        riboflavinMg: s2(best.micros.riboflavinMg),
        niacinMg: s2(best.micros.niacinMg),
        pantothenicMg: s2(best.micros.pantothenicMg),
        vitaminB6Mg: s2(best.micros.vitaminB6Mg),
        folateMcg: s(best.micros.folateMcg),
        vitaminB12Mcg: s2(best.micros.vitaminB12Mcg),
        cholineMg: s(best.micros.cholineMg),
        magnesiumMg: s(best.micros.magnesiumMg),
        phosphorusMg: s(best.micros.phosphorusMg),
        zincMg: s2(best.micros.zincMg),
        copperMg: s2(best.micros.copperMg),
        manganeseMg: s2(best.micros.manganeseMg),
        seleniumMcg: s(best.micros.seleniumMcg),
        omega3G: s2(best.micros.omega3G),
      },
    };
  } catch {
    return undefined;
  }
}

// ---- Shared OpenFoodFacts item mapper & nutrition filter ----
function hasValidOffNutrition(p: any): boolean {
  const name = String(p?.product_name || p?.product_name_en || '').trim();
  const n = p?.nutriments || {};
  const hasEnergy =
    Number(n['energy-kcal_100g']) > 0 ||
    Number(n['energy-kcal_serving']) > 0 ||
    Number(n['energy-kj_100g']) > 0 ||
    Number(n['energy_100g']) > 0;
  const hasMacro =
    Number(n.proteins_100g) > 0 ||
    Number(n.proteins_serving) > 0 ||
    Number(n.carbohydrates_100g) > 0 ||
    Number(n.carbohydrates_serving) > 0 ||
    Number(n.fat_100g) > 0 ||
    Number(n.fat_serving) > 0;
  return name.length >= 2 && (hasEnergy || hasMacro);
}

function mapOffSearchProduct(p: any, idPrefix: string, dataType: string, verifiedBy: string): NormalizedFood {
  const code = String(p.code || '').replace(/[^0-9]/g, '').slice(0, 40);
  const mapped = mapOpenFoodFactsProduct(p, code);
  return {
    ...mapped,
    id: `${idPrefix}-${code || Math.random().toString(36).slice(2, 8)}`,
    source: 'usda_search' as const,
    dataType,
    confidence: 'high' as const,
    verifiedBy,
  };
}

// ---- Helper: query OpenFoodFacts Search-a-licious (5M+ global foods, fast full-text) ----
async function queryOpenFoodFactsSearch(
  query: string,
  pageSize = 40,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `off:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  // Primary: modern Search-a-licious full-text index (~5M foods, fuzzy & cultural dish support)
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const salUrl =
      `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query.slice(0, 120))}` +
      `&page_size=${pageSize}&page=${pageNumber}`;
    const response = await fetch(salUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (response.ok) {
      const data: any = await response.json();
      const hits = Array.isArray(data.hits) ? data.hits : [];
      const foods: NormalizedFood[] = hits
        .filter(hasValidOffNutrition)
        .map((p: any) => mapOffSearchProduct(p, 'off', 'OpenFoodFacts', 'OpenFoodFacts Global'));
      const result = { foods, totalHits: Number(data.count) || foods.length };
      if (foods.length > 0) setCached(cacheKey, result, 15 * 60 * 1000);
      return result;
    }
  } catch {
    // Fallback below
  } finally {
    clearTimeout(timeout);
  }

  // Fallback: legacy cgi/search.pl
  const fbController = new AbortController();
  const fbTimeout = setTimeout(() => fbController.abort(), 7000);
  try {
    const url =
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&search_simple=1&action=process&json=1&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: fbController.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'off', 'OpenFoodFacts', 'OpenFoodFacts Global'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 15 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(fbTimeout);
  }
}

// ---- Helper: query OpenFoodFacts API v2 (catches international items not yet in Search-a-licious) ----
async function queryOpenFoodFactsV2Search(
  query: string,
  pageSize = 30,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `offv2:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://world.openfoodfacts.org/api/v2/search?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'offv2', 'OpenFoodFacts v2', 'OpenFoodFacts Global'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 15 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: query US OpenFoodFacts regional retail index (US brands & grocery products) ----
async function queryUsOpenFoodFactsSearch(
  query: string,
  pageSize = 24,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `usoff:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://us.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&search_simple=1&action=process&json=1&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'usoff', 'US Retail DB', 'OpenFoodFacts US'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 15 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: query UK OpenFoodFacts API v2 (203K+ UK grocery & supermarket products) ----
async function queryUkOpenFoodFactsSearch(
  query: string,
  pageSize = 24,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `ukoff:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://uk.openfoodfacts.org/api/v2/search?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'ukoff', 'UK Retail DB', 'OpenFoodFacts UK'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: query France / EU OpenFoodFacts (massive European grocery index) ----
async function queryFrOpenFoodFactsSearch(
  query: string,
  pageSize = 20,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `froff:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://fr.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&search_simple=1&action=process&json=1&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'froff', 'EU Retail DB', 'OpenFoodFacts EU'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: query Canada OpenFoodFacts (132K+ Canadian retail foods) ----
async function queryCaOpenFoodFactsSearch(
  query: string,
  pageSize = 24,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `caoff:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://ca.openfoodfacts.org/api/v2/search?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'caoff', 'CA Retail DB', 'OpenFoodFacts Canada'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: query Spain / LatAm OpenFoodFacts (364K+ products) ----
async function queryEsOpenFoodFactsSearch(
  query: string,
  pageSize = 24,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `esoff:${query.toLowerCase().trim()}|${pageSize}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://es.openfoodfacts.org/api/v2/search?search_terms=${encodeURIComponent(query.slice(0, 120))}` +
      `&page_size=${pageSize}&page=${pageNumber}` +
      `&fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
      },
    });
    if (!response.ok) return { foods: [], totalHits: 0 };
    const data: any = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    const foods: NormalizedFood[] = products
      .filter(hasValidOffNutrition)
      .map((p: any) => mapOffSearchProduct(p, 'esoff', 'ES/LatAm Retail DB', 'OpenFoodFacts ES'));
    const result = { foods, totalHits: Number(data.count) || foods.length };
    if (foods.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: Health Canada Canadian Nutrient File (CNF — 5,700+ lab-verified generic & whole foods) ----
interface CnfCatalogItem {
  food_code: number;
  food_description: string;
  norm: string;
}

let cnfCatalogCache: { expiresAt: number; items: CnfCatalogItem[] } | null = null;
let cnfCatalogInFlight: Promise<CnfCatalogItem[]> | null = null;

async function loadCnfCatalog(): Promise<CnfCatalogItem[]> {
  if (cnfCatalogCache && Date.now() < cnfCatalogCache.expiresAt) {
    return cnfCatalogCache.items;
  }
  if (cnfCatalogInFlight) return cnfCatalogInFlight;

  cnfCatalogInFlight = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(
        'https://food-nutrition.canada.ca/api/canadian-nutrient-file/food/?lang=en&type=json',
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return [];
      const raw: any[] = await res.json();
      if (!Array.isArray(raw)) return [];
      const items: CnfCatalogItem[] = raw
        .filter((r) => Number(r?.food_code) > 0 && typeof r?.food_description === 'string')
        .map((r) => ({
          food_code: Number(r.food_code),
          food_description: String(r.food_description).trim(),
          norm: normalizeForMatch(String(r.food_description)),
        }));
      if (items.length > 0) {
        cnfCatalogCache = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, items };
      }
      return items;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
      cnfCatalogInFlight = null;
    }
  })();

  return cnfCatalogInFlight;
}

async function fetchCnfFoodDetail(item: CnfCatalogItem): Promise<NormalizedFood | null> {
  const cacheKey = `cnf_food:${item.food_code}`;
  const cached = getCached<NormalizedFood>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const [nutrRes, servRes] = await Promise.all([
      fetch(
        `https://food-nutrition.canada.ca/api/canadian-nutrient-file/nutrientamount/?lang=en&id=${item.food_code}&type=json`,
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      ),
      fetch(
        `https://food-nutrition.canada.ca/api/canadian-nutrient-file/servingsize/?lang=en&id=${item.food_code}&type=json`,
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      ).catch(() => null),
    ]);
    if (!nutrRes.ok) return null;
    const nutrArr: any[] = await nutrRes.json();
    if (!Array.isArray(nutrArr) || nutrArr.length === 0) return null;

    const byId = new Map<number, number>();
    for (const row of nutrArr) {
      const nid = Number(row?.nutrient_name_id);
      const val = Number(row?.nutrient_value);
      if (Number.isFinite(nid) && Number.isFinite(val) && val >= 0) {
        byId.set(nid, val);
      }
    }

    const servingsRaw: any[] = servRes && servRes.ok ? await servRes.json().catch(() => []) : [];
    const validMeasures = Array.isArray(servingsRaw)
      ? servingsRaw.filter((m) => {
          const cf = Number(m?.conversion_factor_value);
          return Number.isFinite(cf) && cf >= 0.05 && cf <= 10 && m?.measure_name;
        })
      : [];

    const firstMeasure = validMeasures[0];
    const scale = firstMeasure ? Number(firstMeasure.conversion_factor_value) : 1;
    const servingGrams = round1(100 * scale);
    const servingLabel = firstMeasure
      ? `${String(firstMeasure.measure_name).trim()} (${servingGrams}g)`
      : '100 g';

    const servingOptions: ServingOption[] = buildServingOptions(
      servingLabel,
      servingGrams,
      validMeasures.slice(0, 4).map((m) => ({
        disseminationText: String(m.measure_name).trim(),
        gramWeight: round1(Number(m.conversion_factor_value) * 100),
      }))
    );

    const g = (id: number) => round1((byId.get(id) || 0) * scale);
    const g2 = (id: number) => round2((byId.get(id) || 0) * scale);
    const proteinG = g(203);
    const fatG = g(204);
    const carbsG = g(205);
    const fiberG = g(291);
    const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
    const rawCal = Math.round((byId.get(208) || 0) * scale);
    const calories = rawCal > 0 ? rawCal : atwaterCalories;
    if (calories <= 0 && proteinG <= 0 && carbsG <= 0 && fatG <= 0) return null;

    const food: NormalizedFood = {
      id: `cnf-${item.food_code}`,
      name: item.food_description.slice(0, 160),
      brand: 'Health Canada CNF',
      barcode: '',
      servingLabel: servingLabel.slice(0, 80),
      servingGrams,
      servingOptions,
      source: 'usda_search',
      dataType: 'Canadian Nutrient File (Lab)',
      confidence: 'high',
      verifiedBy: 'Health Canada CNF Lab',
      calories,
      atwaterCalories,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      sugarG: g(269),
      saturatedFatG: g(606),
      cholesterolMg: g(601),
      micros: {
        sodiumMg: g(307),
        potassiumMg: g(306),
        calciumMg: g(301),
        ironMg: g(303),
        vitaminAMcg: g(814),
        vitaminCMg: g(401),
        vitaminDMcg: g(339),
        vitaminEMg: g(323),
        vitaminKMcg: g(430),
        thiaminMg: g2(404),
        riboflavinMg: g2(405),
        niacinMg: g2(406),
        pantothenicMg: g2(410),
        vitaminB6Mg: g2(415),
        folateMcg: g(815) || g(417),
        vitaminB12Mcg: g2(418),
        cholineMg: g(421),
        magnesiumMg: g(304),
        phosphorusMg: g(305),
        zincMg: g2(309),
        copperMg: g2(312),
        manganeseMg: g2(315),
        seleniumMcg: g(317),
        omega3G: round2(
          ((byId.get(851) || 0) + (byId.get(629) || 0) + (byId.get(621) || 0) + (byId.get(631) || 0)) * scale
        ),
      },
    };
    setCached(cacheKey, food, 6 * 60 * 60 * 1000);
    return food;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function queryCnfSearch(
  query: string,
  limit = 8,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `cnf_q:${query.toLowerCase().trim()}|${limit}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const catalog = await loadCnfCatalog();
  if (catalog.length === 0) return { foods: [], totalHits: 0 };

  const qNorm = normalizeForMatch(query);
  const tokens = getDistinctiveTokens(query);
  if (!qNorm || tokens.length === 0) return { foods: [], totalHits: 0 };

  const scored: Array<{ item: CnfCatalogItem; score: number }> = [];
  for (const item of catalog) {
    let matched = 0;
    let score = 0;
    if (item.norm === qNorm) score += 140;
    else if (item.norm.startsWith(qNorm)) score += 70;
    else if (item.norm.includes(qNorm)) score += 45;

    for (const t of tokens) {
      if (item.norm.includes(t)) {
        matched++;
        score += 25;
      }
    }
    if (matched === 0) continue;
    const coverage = matched / tokens.length;
    if (coverage < 0.5) continue;
    if (matched === tokens.length) score += 40;
    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const start = (pageNumber - 1) * limit;
  const pageItems = scored.slice(start, start + limit).map((s) => s.item);
  if (pageItems.length === 0) return { foods: [], totalHits: scored.length };

  const hydrated = (await Promise.all(pageItems.map((it) => fetchCnfFoodDetail(it)))).filter(
    (f): f is NormalizedFood => Boolean(f)
  );
  const result = { foods: hydrated, totalHits: scored.length };
  if (hydrated.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
  return result;
}

// ---- Helper: NIH Dietary Supplement Label Database (DSLD v9 — 214K+ Supplements, Proteins, Vitamins & Electrolytes) ----
const DSLD_FDA_DAILY_VALUES: Record<string, number> = {
  protein: 50,
  totalfat: 78,
  saturatedfat: 20,
  cholesterol: 300,
  sodium: 2300,
  totalcarbohydrate: 275,
  dietaryfiber: 28,
  potassium: 4700,
  calcium: 1300,
  iron: 18,
  vitamina: 900,
  vitaminc: 90,
  vitamind: 20,
  vitamine: 15,
  vitamink: 120,
  thiamin: 1.2,
  riboflavin: 1.3,
  niacin: 16,
  pantothenicacid: 5,
  vitaminb6: 1.7,
  folate: 400,
  folicacid: 400,
  vitaminb12: 2.4,
  choline: 550,
  magnesium: 420,
  phosphorus: 1250,
  zinc: 11,
  copper: 0.9,
  manganese: 2.3,
  selenium: 55,
};

function normalizeDsldUnit(val: number, unit: string, key: string): number {
  const u = unit.trim().toLowerCase();
  if (!Number.isFinite(val) || val <= 0) return 0;
  // Convert to standard target units: macros & omega3 in g, vitA/D/K/B12/folate/selenium in mcg, others in mg
  const wantsMcg = ['vitamina', 'vitamind', 'vitamink', 'vitaminb12', 'folate', 'folicacid', 'selenium'].includes(key);
  const wantsG = ['protein', 'totalfat', 'saturatedfat', 'totalcarbohydrate', 'dietaryfiber', 'totalsugars', 'sugars', 'omega3'].includes(key);
  const wantsRound2 = ['thiamin', 'riboflavin', 'niacin', 'pantothenicacid', 'vitaminb6', 'vitaminb12', 'zinc', 'copper', 'manganese', 'omega3'].includes(key);
  const rnd = wantsRound2 ? round2 : round1;

  if (u === 'iu') {
    if (key === 'vitamina') return rnd(val * 0.3);
    if (key === 'vitamind') return rnd(val * 0.025);
    if (key === 'vitamine') return rnd(val * 0.67);
    return 0;
  }
  if (wantsG) {
    if (u === 'mg' || u === 'milligram' || u === 'milligrams') return rnd(val / 1000);
    return rnd(val);
  }
  if (wantsMcg) {
    if (u === 'mg' || u === 'milligram' || u === 'milligrams') return rnd(val * 1000);
    return rnd(val);
  }
  // Wants mg
  if (u.includes('gram') || u === 'g') return rnd(val * 1000);
  if (u === 'mcg' || u === 'µg' || u === 'ug') return rnd(val / 1000);
  return rnd(val);
}

function mapDsldLabelToNormalizedFood(label: any, forcedSource: 'usda_search' | 'barcode' = 'usda_search'): NormalizedFood | null {
  if (!label || !label.fullName) return null;
  const id = String(label.id || label.dsldId || '');
  const barcode = String(label.upcSku || '').replace(/[^0-9]/g, '').slice(0, 40);
  const ss = Array.isArray(label.servingSizes) ? label.servingSizes[0] : null;
  const ssQty = Number(ss?.minQuantity || ss?.maxQuantity || 1);
  const ssUnit = String(ss?.unit || 'serving').trim();
  const ssNotes = String(ss?.notes || '').trim();
  const servingLabel = ssNotes
    ? `${ssNotes} (${ssQty} ${ssUnit})`.slice(0, 80)
    : `${ssQty} ${ssUnit}`.slice(0, 80);

  let servingGrams = 5;
  const normSs = normalizeServingGrams(ssQty, ssUnit.replace(/\(s\)/gi, ''));
  if (normSs) {
    servingGrams = normSs.grams;
  } else if (ssNotes) {
    const parsedFromNote = parseGramsFromServingText(ssNotes);
    if (parsedFromNote) servingGrams = parsedFromNote;
  }

  const rows: any[] = Array.isArray(label.ingredientRows) ? label.ingredientRows : [];
  const extracted = new Map<string, number>();

  for (const row of rows) {
    const rawName = String(row?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!rawName) continue;
    const qtyList: any[] = Array.isArray(row?.quantity)
      ? row.quantity
      : Array.isArray(row?.qty)
      ? row.qty
      : [];
    const entry = qtyList.find((q) => Number(q?.servingSizeOrder) === 1) || qtyList[0];
    if (!entry) continue;

    let key = rawName;
    if (rawName === 'calories' || rawName === 'energy') key = 'calories';
    else if (rawName === 'protein') key = 'protein';
    else if (rawName.includes('totalcarbohydrate') || rawName === 'carbohydrate' || rawName === 'carbohydrates') key = 'totalcarbohydrate';
    else if (rawName.includes('dietaryfiber') || rawName === 'fiber') key = 'dietaryfiber';
    else if (rawName.includes('totalsugar') || rawName === 'sugars' || rawName === 'addedsugars') {
      if (rawName === 'addedsugars') continue;
      key = 'totalsugars';
    } else if (rawName === 'totalfat' || rawName === 'fat') key = 'totalfat';
    else if (rawName.includes('saturatedfat')) key = 'saturatedfat';
    else if (rawName === 'cholesterol') key = 'cholesterol';
    else if (rawName === 'sodium') key = 'sodium';
    else if (rawName === 'potassium') key = 'potassium';
    else if (rawName === 'calcium') key = 'calcium';
    else if (rawName === 'iron') key = 'iron';
    else if (rawName.startsWith('vitamina')) key = 'vitamina';
    else if (rawName.startsWith('vitaminc')) key = 'vitaminc';
    else if (rawName.startsWith('vitamind')) key = 'vitamind';
    else if (rawName.startsWith('vitamine')) key = 'vitamine';
    else if (rawName.startsWith('vitamink')) key = 'vitamink';
    else if (rawName.startsWith('vitaminb12')) key = 'vitaminb12';
    else if (rawName.startsWith('thiamin') || rawName.startsWith('vitaminb1')) key = 'thiamin';
    else if (rawName.startsWith('riboflavin') || rawName.startsWith('vitaminb2')) key = 'riboflavin';
    else if (rawName.startsWith('niacin') || rawName.startsWith('vitaminb3')) key = 'niacin';
    else if (rawName.startsWith('pantothenic') || rawName.startsWith('vitaminb5')) key = 'pantothenicacid';
    else if (rawName.startsWith('vitaminb6') || rawName === 'pyridoxine') key = 'vitaminb6';
    else if (rawName === 'folate' || rawName === 'folicacid') key = 'folate';
    else if (rawName.startsWith('choline')) key = 'choline';
    else if (rawName === 'magnesium') key = 'magnesium';
    else if (rawName === 'phosphorus') key = 'phosphorus';
    else if (rawName === 'zinc') key = 'zinc';
    else if (rawName === 'copper') key = 'copper';
    else if (rawName === 'manganese') key = 'manganese';
    else if (rawName === 'selenium') key = 'selenium';
    else if (rawName.includes('omega3') || rawName === 'totalomega3' || rawName === 'epandha') key = 'omega3';

    const rawQty = Number(entry?.quantity);
    const unit = String(entry?.unit || '');
    let val = 0;

    if (key === 'calories') {
      val = Number.isFinite(rawQty) && rawQty > 0 ? Math.round(rawQty) : 0;
    } else if (Number.isFinite(rawQty) && rawQty > 0 && unit.toUpperCase() !== 'NP') {
      val = normalizeDsldUnit(rawQty, unit, key);
    } else {
      const dvRows: any[] = Array.isArray(entry?.dailyValueTargetGroup) ? entry.dailyValueTargetGroup : [];
      const pct = Number(dvRows[0]?.percent);
      const dvRef = DSLD_FDA_DAILY_VALUES[key];
      if (Number.isFinite(pct) && pct > 0 && dvRef) {
        val = round2((pct / 100) * dvRef);
      }
    }

    if (val > 0 && !extracted.has(key)) {
      extracted.set(key, val);
    }
  }

  const proteinG = extracted.get('protein') || 0;
  const carbsG = extracted.get('totalcarbohydrate') || 0;
  const fatG = extracted.get('totalfat') || 0;
  const fiberG = extracted.get('dietaryfiber') || 0;
  const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
  const rawCal = extracted.get('calories') || 0;
  const calories = rawCal > 0 ? rawCal : atwaterCalories;

  const micros: Micros = {
    sodiumMg: extracted.get('sodium') || 0,
    potassiumMg: extracted.get('potassium') || 0,
    calciumMg: extracted.get('calcium') || 0,
    ironMg: extracted.get('iron') || 0,
    vitaminAMcg: extracted.get('vitamina') || 0,
    vitaminCMg: extracted.get('vitaminc') || 0,
    vitaminDMcg: extracted.get('vitamind') || 0,
    vitaminEMg: extracted.get('vitamine') || 0,
    vitaminKMcg: extracted.get('vitamink') || 0,
    thiaminMg: extracted.get('thiamin') || 0,
    riboflavinMg: extracted.get('riboflavin') || 0,
    niacinMg: extracted.get('niacin') || 0,
    pantothenicMg: extracted.get('pantothenicacid') || 0,
    vitaminB6Mg: extracted.get('vitaminb6') || 0,
    folateMcg: extracted.get('folate') || 0,
    vitaminB12Mcg: extracted.get('vitaminb12') || 0,
    cholineMg: extracted.get('choline') || 0,
    magnesiumMg: extracted.get('magnesium') || 0,
    phosphorusMg: extracted.get('phosphorus') || 0,
    zincMg: extracted.get('zinc') || 0,
    copperMg: extracted.get('copper') || 0,
    manganeseMg: extracted.get('manganese') || 0,
    seleniumMcg: extracted.get('selenium') || 0,
    omega3G: extracted.get('omega3') || 0,
  };

  const hasAnyNutrient =
    calories > 0 ||
    proteinG > 0 ||
    carbsG > 0 ||
    fatG > 0 ||
    Object.values(micros).some((v) => v > 0);
  if (!hasAnyNutrient) return null;

  const dateInfo = parseLabelTimestamp(label.entryDate);
  return {
    id: `dsld-${id}`,
    name: String(label.fullName).trim().slice(0, 160),
    brand: String(label.brandName || '').trim().slice(0, 120),
    barcode,
    servingLabel,
    servingGrams,
    servingOptions: buildServingOptions(servingLabel, servingGrams),
    source: forcedSource,
    dataType: 'NIH DSLD Supplement',
    confidence: 'high',
    verifiedBy: 'NIH DSLD Label DB',
    labelDate: dateInfo.isoDate,
    isStaleLabel: forcedSource === 'barcode' ? dateInfo.isStale : false,
    calories,
    atwaterCalories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    sugarG: extracted.get('totalsugars') || 0,
    saturatedFatG: extracted.get('saturatedfat') || 0,
    cholesterolMg: extracted.get('cholesterol') || 0,
    micros,
  };
}

async function fetchDsldLabelDetail(
  labelId: string | number,
  forcedSource: 'usda_search' | 'barcode' = 'usda_search'
): Promise<NormalizedFood | null> {
  const cacheKey = `dsld_lbl:${labelId}:${forcedSource}`;
  const cached = getCached<NormalizedFood>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://api.ods.od.nih.gov/dsld/v9/label/${encodeURIComponent(String(labelId))}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const raw: any = await res.json();
    const mapped = mapDsldLabelToNormalizedFood(raw, forcedSource);
    if (mapped) setCached(cacheKey, mapped, 24 * 60 * 60 * 1000);
    return mapped;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function queryDsldSearch(
  query: string,
  size = 10,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `dsld_q:${query.toLowerCase().trim()}|${size}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const from = Math.max(0, (pageNumber - 1) * size);
    const url = `https://api.ods.od.nih.gov/dsld/v9/search-filter?q=${encodeURIComponent(
      query.slice(0, 120)
    )}&size=${Math.min(16, size)}&from=${from}`;
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return { foods: [], totalHits: 0 };
    const data: any = await res.json();
    const hits: any[] = Array.isArray(data?.hits) ? data.hits : [];
    const totalHits = Number(data?.stats?.count) || hits.length;
    if (hits.length === 0) return { foods: [], totalHits: 0 };

    const topIds = hits
      .slice(0, 8)
      .map((h) => h?._source?.dsldId || h?._id)
      .filter(Boolean);
    const foods = (await Promise.all(topIds.map((id) => fetchDsldLabelDetail(id, 'usda_search')))).filter(
      (f): f is NormalizedFood => Boolean(f)
    );
    const result = { foods, totalHits };
    if (foods.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
    return result;
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

async function lookupDsldByBarcode(
  rawCode: string,
  codeVariants: string[]
): Promise<{ food: NormalizedFood; registry: string; ts: number } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const candidates = codeVariants.slice(0, 2);
    const responses = await Promise.all(
      candidates.map(async (c) => {
        const res = await fetch(
          `https://api.ods.od.nih.gov/dsld/v9/search-filter?q=${encodeURIComponent(c)}&size=4`,
          { signal: controller.signal, headers: { Accept: 'application/json' } }
        ).catch(() => null);
        if (!res || !res.ok) return [] as any[];
        const data: any = await res.json().catch(() => null);
        return Array.isArray(data?.hits) ? data.hits : [];
      })
    );
    const uniqueIds = Array.from(
      new Set(
        responses
          .flat()
          .map((h) => String(h?._source?.dsldId || h?._id || '').trim())
          .filter(Boolean)
      )
    ).slice(0, 4);
    if (uniqueIds.length === 0) return null;

    const hydrated = (await Promise.all(uniqueIds.map((id) => fetchDsldLabelDetail(id, 'barcode')))).filter(
      (f): f is NormalizedFood => Boolean(f)
    );
    const exactMatches = hydrated.filter((f) => {
      const sku = String(f.barcode || '').replace(/[^0-9]/g, '');
      return sku && codeVariants.some((v) => sku === v || sku.endsWith(v) || v.endsWith(sku));
    });
    if (exactMatches.length === 0) return null;

    exactMatches.sort((a, b) => parseLabelTimestamp(b.labelDate).ts - parseLabelTimestamp(a.labelDate).ts);
    const best = exactMatches[0];
    return {
      food: { ...best, barcode: rawCode },
      registry: 'NIH DSLD Supplement DB',
      ts: parseLabelTimestamp(best.labelDate).ts,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: Live Web & Menu Nutrition Supplement when static DBs lack an exact restaurant/niche hit ----
async function queryLiveMenuAndNicheFallback(query: string): Promise<NormalizedFood[]> {
  if (!process.env.GEMINI_API_KEY) return [];
  const cacheKey = `menu_fb:${query.toLowerCase().trim()}`;
  const cached = getCached<NormalizedFood[]>(cacheKey);
  if (cached) return cached;

  try {
    const grounded = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Search for CURRENT official restaurant nutrition menus, branded product labels, or verified cultural dish nutrition for the exact query. Return concise factual nutrition (serving label, grams, calories, protein, carbs, fat, fiber, sugars, saturated fat, cholesterol, sodium, calcium, iron, potassium) for up to 2 exact variations. Reply NOT_FOUND if unknown.',
          input: `Exact official Nutrition Facts for: "${query.slice(0, 120)}"`,
          tools: [{ type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
      0,
      7500
    );

    const notes = grounded.output_text?.trim() || '';
    const citations = extractCitations(grounded.steps);
    if (!notes || notes.includes('NOT_FOUND')) return [];

    const structured = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Convert the verified menu/nutrition lookup into JSON (1-2 items max). Use exact published calories & macros and realistic micronutrients.',
          input: `Query: "${query}"\nVerified research:\n${notes}`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: nutritionJsonSchema,
          },
          generation_config: { thinking_level: 'low' },
        }),
      0,
      7500
    );

    const raw = structured.output_text?.trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const items: any[] = Array.isArray(parsed?.items) ? parsed.items.slice(0, 2) : [];
    const mapped: NormalizedFood[] = items
      .filter((it) => it?.name)
      .map((it, idx) => {
        const servingGrams = round1(Number(it.servingGrams) || 100);
        const servingLabel = String(it.servingLabel || `${Math.round(servingGrams)} g`).slice(0, 80);
        const proteinG = round1(Number(it.proteinG) || 0);
        const carbsG = round1(Number(it.carbsG) || 0);
        const fatG = round1(Number(it.fatG) || 0);
        const fiberG = round1(Number(it.fiberG) || 0);
        const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
        const rawCal = Math.round(Math.max(0, Number(it.calories) || 0));
        return {
          id: `webmenu-${Date.now()}-${idx}`,
          name: String(it.name).trim().slice(0, 160),
          brand: String(it.brand || '').trim().slice(0, 120),
          barcode: '',
          servingLabel,
          servingGrams,
          servingOptions: buildServingOptions(servingLabel, servingGrams),
          source: 'usda_search',
          dataType: 'Live Menu & Web Check',
          confidence: citations.length > 0 ? 'high' : 'medium',
          verifiedBy: citations.length > 0 ? 'Live Menu & Web Check' : 'AI Web Check',
          labelDate: new Date().toISOString().slice(0, 10),
          sources: idx === 0 ? citations : [],
          reasoning: String(it.reasoning || '').trim().slice(0, 180) || undefined,
          calories: rawCal > 0 ? rawCal : atwaterCalories,
          atwaterCalories,
          proteinG,
          carbsG,
          fatG,
          fiberG,
          sugarG: round1(Number(it.sugarG) || 0),
          saturatedFatG: round1(Number(it.saturatedFatG) || 0),
          cholesterolMg: round1(Number(it.cholesterolMg) || 0),
          micros: {
            sodiumMg: round1(Number(it.sodiumMg) || 0),
            potassiumMg: round1(Number(it.potassiumMg) || 0),
            calciumMg: round1(Number(it.calciumMg) || 0),
            ironMg: round1(Number(it.ironMg) || 0),
            vitaminAMcg: round1(Number(it.vitaminAMcg) || 0),
            vitaminCMg: round1(Number(it.vitaminCMg) || 0),
            vitaminDMcg: round1(Number(it.vitaminDMcg) || 0),
            vitaminEMg: round1(Number(it.vitaminEMg) || 0),
            vitaminKMcg: round1(Number(it.vitaminKMcg) || 0),
            thiaminMg: round2(Number(it.thiaminMg) || 0),
            riboflavinMg: round2(Number(it.riboflavinMg) || 0),
            niacinMg: round2(Number(it.niacinMg) || 0),
            pantothenicMg: round2(Number(it.pantothenicMg) || 0),
            vitaminB6Mg: round2(Number(it.vitaminB6Mg) || 0),
            folateMcg: round1(Number(it.folateMcg) || 0),
            vitaminB12Mcg: round2(Number(it.vitaminB12Mcg) || 0),
            cholineMg: round1(Number(it.cholineMg) || 0),
            magnesiumMg: round1(Number(it.magnesiumMg) || 0),
            phosphorusMg: round1(Number(it.phosphorusMg) || 0),
            zincMg: round2(Number(it.zincMg) || 0),
            copperMg: round2(Number(it.copperMg) || 0),
            manganeseMg: round2(Number(it.manganeseMg) || 0),
            seleniumMcg: round1(Number(it.seleniumMcg) || 0),
            omega3G: round2(Number(it.omega3G) || 0),
          },
        };
      });
    if (mapped.length > 0) setCached(cacheKey, mapped, 12 * 60 * 60 * 1000);
    return mapped;
  } catch {
    return [];
  }
}

// ---- Helper: Relevance scorer for merged database results ----
function scoreFoodMatch(food: NormalizedFood, query: string): number {
  return evaluateFoodRelevance(food, query).score;
}

// ---- Helper: Sweden Livsmedelsverket Official Lab Food Composition API (2,600+ EuroFIR foods, English, updated 2026) ----
interface SwedenCatalogItem {
  nummer: number;
  namn: string;
  norm: string;
  version?: string;
}

let swedenCatalogCache: { expiresAt: number; items: SwedenCatalogItem[] } | null = null;
let swedenCatalogLoading: Promise<SwedenCatalogItem[]> | null = null;

async function loadSwedenCatalog(): Promise<SwedenCatalogItem[]> {
  if (swedenCatalogCache && Date.now() < swedenCatalogCache.expiresAt) {
    return swedenCatalogCache.items;
  }
  if (swedenCatalogLoading) return swedenCatalogLoading;

  swedenCatalogLoading = (async () => {
    const all: SwedenCatalogItem[] = [];
    const pageSize = 500;
    try {
      for (let offset = 0; offset < 4000; offset += pageSize) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(
            `https://dataportal.livsmedelsverket.se/livsmedel/api/v1/livsmedel?offset=${offset}&limit=${pageSize}&sprak=2`,
            { signal: controller.signal, headers: { Accept: 'application/json' } }
          );
          if (!res.ok) break;
          const data: any = await res.json();
          const batch: any[] = Array.isArray(data?.livsmedel) ? data.livsmedel : [];
          for (const row of batch) {
            const num = Number(row?.nummer);
            const name = String(row?.namn || '').trim();
            if (!Number.isFinite(num) || !name) continue;
            all.push({
              nummer: num,
              namn: name,
              norm: normalizeForMatch(name),
              version: typeof row?.version === 'string' ? row.version : undefined,
            });
          }
          const total = Number(data?._meta?.totalRecords || 0);
          if (batch.length < pageSize || (total > 0 && offset + batch.length >= total)) break;
        } finally {
          clearTimeout(timeout);
        }
      }
      if (all.length > 0) {
        swedenCatalogCache = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, items: all };
      }
      return all;
    } catch {
      return [];
    } finally {
      swedenCatalogLoading = null;
    }
  })();

  return swedenCatalogLoading;
}

async function fetchSwedenFoodDetail(item: SwedenCatalogItem): Promise<NormalizedFood | null> {
  const cacheKey = `se_food:${item.nummer}`;
  const cached = getCached<NormalizedFood>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://dataportal.livsmedelsverket.se/livsmedel/api/v1/livsmedel/${item.nummer}/naringsvarden?sprak=2`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const rows: any[] = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const byCode = new Map<string, number>();
    for (const r of rows) {
      const code = String(r?.euroFIRkod || r?.forkortning || '').toUpperCase();
      const val = Number(r?.varde);
      if (code && Number.isFinite(val) && val >= 0) {
        if (code === 'ENERC' && String(r?.enhet || '').toLowerCase() === 'kj') continue;
        byCode.set(code, val);
      }
    }

    const g1 = (code: string) => round1(byCode.get(code) || 0);
    const g2 = (code: string) => round2(byCode.get(code) || 0);
    const proteinG = g1('PROT');
    const carbsG = g1('CHO');
    const fatG = g1('FAT');
    const fiberG = g1('FIBT');
    const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
    const rawCal = Math.round(byCode.get('ENERC') || 0);
    const calories = rawCal > 0 ? rawCal : atwaterCalories;
    if (calories <= 0 && proteinG <= 0 && carbsG <= 0 && fatG <= 0) return null;

    const dateInfo = parseLabelTimestamp(item.version);
    const food: NormalizedFood = {
      id: `se-${item.nummer}`,
      name: item.namn.slice(0, 160),
      brand: 'Swedish Food Agency (Lab)',
      barcode: '',
      servingLabel: '100 g',
      servingGrams: 100,
      servingOptions: buildServingOptions('100 g', 100),
      source: 'usda_search',
      dataType: 'EuroFIR Lab (Sweden)',
      confidence: 'high',
      verifiedBy: 'Swedish Food Agency Lab',
      labelDate: dateInfo.isoDate,
      isStaleLabel: false,
      calories,
      atwaterCalories,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      sugarG: g1('SUGAR'),
      saturatedFatG: g1('FASAT'),
      cholesterolMg: g1('CHORL'),
      micros: {
        sodiumMg: g1('NA'),
        potassiumMg: g1('K'),
        calciumMg: g1('CA'),
        ironMg: g1('FE'),
        vitaminAMcg: g1('VITA'),
        vitaminCMg: g1('VITC'),
        vitaminDMcg: g1('VITD'),
        vitaminEMg: g1('VITE'),
        vitaminKMcg: 0,
        thiaminMg: g2('THIACLHCL'),
        riboflavinMg: g2('RIBF'),
        niacinMg: g2('NIA'),
        pantothenicMg: 0,
        vitaminB6Mg: g2('VITB6'),
        folateMcg: g1('FOL'),
        vitaminB12Mcg: g2('VITB12'),
        cholineMg: 0,
        magnesiumMg: g1('MG'),
        phosphorusMg: g1('P'),
        zincMg: g2('ZN'),
        copperMg: 0,
        manganeseMg: 0,
        seleniumMcg: g1('SE'),
        omega3G: round2(
          (byCode.get('F18:3') || 0) +
            (byCode.get('F20:5') || 0) +
            (byCode.get('F22:6') || 0) +
            (byCode.get('F22:5') || 0)
        ),
      },
    };
    setCached(cacheKey, food, 6 * 60 * 60 * 1000);
    return food;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function querySwedenSearch(
  query: string,
  limit = 6,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const cacheKey = `se_q:${query.toLowerCase().trim()}|${limit}|${pageNumber}`;
  const cached = getCached<{ foods: NormalizedFood[]; totalHits: number }>(cacheKey);
  if (cached) return cached;

  const catalog = await loadSwedenCatalog();
  if (catalog.length === 0) return { foods: [], totalHits: 0 };

  const qNorm = normalizeForMatch(query);
  const tokens = getDistinctiveTokens(query);
  if (!qNorm || tokens.length === 0) return { foods: [], totalHits: 0 };

  const scored: Array<{ item: SwedenCatalogItem; score: number }> = [];
  for (const item of catalog) {
    let matched = 0;
    let score = 0;
    if (item.norm === qNorm) score += 140;
    else if (item.norm.startsWith(qNorm)) score += 70;
    else if (item.norm.includes(qNorm)) score += 45;
    for (const t of tokens) {
      if (item.norm.includes(t)) {
        matched++;
        score += 25;
      }
    }
    if (matched === 0) continue;
    if (matched / tokens.length < 0.6) continue;
    if (matched === tokens.length) score += 40;
    scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const start = (pageNumber - 1) * limit;
  const pageItems = scored.slice(start, start + limit).map((s) => s.item);
  if (pageItems.length === 0) return { foods: [], totalHits: scored.length };

  const hydrated = (await Promise.all(pageItems.map((it) => fetchSwedenFoodDetail(it)))).filter(
    (f): f is NormalizedFood => Boolean(f)
  );
  const result = { foods: hydrated, totalHits: scored.length };
  if (hydrated.length > 0) setCached(cacheKey, result, 30 * 60 * 1000);
  return result;
}

// ---- Optional Server-Side FatSecret OAuth2 Connector (supports both Premier v3+barcode and Basic v1 tiers) ----
interface FatSecretTokenState {
  token: string;
  expiresAt: number;
  tier: 'premier' | 'basic';
  hasBarcode: boolean;
}

let fatSecretTokenCache: FatSecretTokenState | null = null;
let fatSecretFailUntil = 0;
let fatSecretIpBlockedUntil = 0;

async function getFatSecretToken(): Promise<FatSecretTokenState | null> {
  const clientId = process.env.FATSECRET_CLIENT_ID?.trim();
  const clientSecret = process.env.FATSECRET_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  if (Date.now() < fatSecretIpBlockedUntil) return null;
  if (fatSecretTokenCache && Date.now() < fatSecretTokenCache.expiresAt) {
    return fatSecretTokenCache;
  }
  if (Date.now() < fatSecretFailUntil) return null;

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const attempts: Array<{ scope: string; tier: 'premier' | 'basic'; hasBarcode: boolean }> = [
    { scope: 'premier barcode', tier: 'premier', hasBarcode: true },
    { scope: 'premier', tier: 'premier', hasBarcode: false },
    { scope: 'basic barcode', tier: 'basic', hasBarcode: true },
    { scope: 'basic', tier: 'basic', hasBarcode: false },
  ];

  let lastStatus = 0;
  let lastErr = '';
  for (const attempt of attempts) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch('https://oauth.fatsecret.com/connect/token', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `grant_type=client_credentials&scope=${encodeURIComponent(attempt.scope)}`,
      });
      if (!res.ok) {
        lastStatus = res.status;
        const txt = await res.text().catch(() => '');
        lastErr = txt.slice(0, 140);
        // Only abort remaining attempts on invalid_client (bad credentials)
        if (res.status === 401 || txt.includes('invalid_client')) break;
        continue;
      }
      const data: any = await res.json();
      if (!data?.access_token) continue;
      const expiresInMs = Math.max(60, Number(data.expires_in) || 3600) * 1000;
      fatSecretTokenCache = {
        token: String(data.access_token),
        expiresAt: Date.now() + expiresInMs - 60_000,
        tier: attempt.tier,
        hasBarcode: attempt.hasBarcode,
      };
      fatSecretFailUntil = 0;
      return fatSecretTokenCache;
    } catch (err: any) {
      lastErr = String(err?.message || err);
    } finally {
      clearTimeout(timeout);
    }
  }

  const isBadCreds = lastStatus === 401 || lastErr.includes('invalid_client');
  console.info(
    `[FatSecret] Optional OAuth unavailable (status ${lastStatus}): ${lastErr || 'unknown error'}${isBadCreds ? ' (pausing retries for 10m)' : ''}`
  );
  fatSecretFailUntil = Date.now() + (isBadCreds ? 10 * 60_000 : 60_000);
  return null;
}

function mapFatSecretServing(food: any, serving: any, forcedSource: 'usda_search' | 'barcode'): NormalizedFood | null {
  if (!food || !serving) return null;
  const metricAmt = Number(serving.metric_serving_amount) || 100;
  const metricUnit = String(serving.metric_serving_unit || 'g').toLowerCase();
  const parsed = normalizeServingGrams(metricAmt, metricUnit);
  const servingGrams = parsed ? parsed.grams : 100;
  const servingLabel = String(serving.serving_description || `${servingGrams} g`).slice(0, 80);
  const proteinG = round1(Number(serving.protein) || 0);
  const carbsG = round1(Number(serving.carbohydrate) || 0);
  const fatG = round1(Number(serving.fat) || 0);
  const fiberG = round1(Number(serving.fiber) || 0);
  const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
  const rawCal = Math.round(Number(serving.calories) || 0);
  return {
    id: `fs-${food.food_id}`,
    name: String(food.food_name || 'Food').trim().slice(0, 160),
    brand: String(food.brand_name || '').trim().slice(0, 120),
    barcode: '',
    servingLabel,
    servingGrams,
    servingOptions: buildServingOptions(servingLabel, servingGrams),
    source: forcedSource,
    dataType: 'FatSecret Verified',
    confidence: 'high',
    verifiedBy: 'FatSecret Platform',
    calories: rawCal > 0 ? rawCal : atwaterCalories,
    atwaterCalories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    sugarG: round1(Number(serving.sugar) || 0),
    saturatedFatG: round1(Number(serving.saturated_fat) || 0),
    cholesterolMg: round1(Number(serving.cholesterol) || 0),
    micros: {
      ...emptyMicros(),
      sodiumMg: round1(Number(serving.sodium) || 0),
      potassiumMg: round1(Number(serving.potassium) || 0),
      calciumMg: round1(Number(serving.calcium) || 0),
      ironMg: round1(Number(serving.iron) || 0),
      vitaminAMcg: round1(Number(serving.vitamin_a) || 0),
      vitaminCMg: round1(Number(serving.vitamin_c) || 0),
      vitaminDMcg: round1(Number(serving.vitamin_d) || 0),
    },
  };
}

function mapFatSecretBasicFood(food: any): NormalizedFood | null {
  if (!food?.food_id || !food?.food_name) return null;
  const desc = String(food.food_description || '');
  // Example: "Per 100g - Calories: 165kcal | Fat: 3.57g | Carbs: 0.00g | Protein: 31.02g"
  const servingMatch = desc.match(/Per\s+([^-|]+?)\s*-/i);
  const servingLabel = (servingMatch ? servingMatch[1].trim() : '1 serving').slice(0, 80);
  const metricMatch = servingLabel.match(/(\d+(?:\.\d+)?)\s*(g|ml|oz|lb|kg|fl\s*oz)\b/i);
  const parsed = metricMatch ? normalizeServingGrams(Number(metricMatch[1]), metricMatch[2]) : null;
  const servingGrams = parsed ? parsed.grams : 100;

  const calMatch = desc.match(/Calories:\s*([\d.]+)/i);
  const fatMatch = desc.match(/Fat:\s*([\d.]+)/i);
  const carbMatch = desc.match(/Carbs:\s*([\d.]+)/i);
  const protMatch = desc.match(/Protein:\s*([\d.]+)/i);

  const proteinG = round1(Number(protMatch?.[1]) || 0);
  const carbsG = round1(Number(carbMatch?.[1]) || 0);
  const fatG = round1(Number(fatMatch?.[1]) || 0);
  const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, 0);
  const rawCal = Math.round(Number(calMatch?.[1]) || 0);
  if (rawCal <= 0 && atwaterCalories <= 0) return null;

  return {
    id: `fs-${food.food_id}`,
    name: String(food.food_name).trim().slice(0, 160),
    brand: String(food.brand_name || '').trim().slice(0, 120),
    barcode: '',
    servingLabel,
    servingGrams,
    servingOptions: buildServingOptions(servingLabel, servingGrams),
    source: 'usda_search',
    dataType: 'FatSecret Verified',
    confidence: 'high',
    verifiedBy: 'FatSecret Platform',
    calories: rawCal > 0 ? rawCal : atwaterCalories,
    atwaterCalories,
    proteinG,
    carbsG,
    fatG,
    fiberG: 0,
    sugarG: 0,
    saturatedFatG: 0,
    cholesterolMg: 0,
    micros: emptyMicros(),
  };
}

async function queryFatSecretSearch(
  query: string,
  limit = 15,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const auth = await getFatSecretToken();
  if (!auth) return { foods: [], totalHits: 0 };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const encodedQuery = encodeURIComponent(query.slice(0, 100));
    const pageIdx = Math.max(0, pageNumber - 1);
    const url =
      auth.tier === 'premier'
        ? `https://platform.fatsecret.com/rest/foods/search/v3?search_expression=${encodedQuery}&max_results=${limit}&page_number=${pageIdx}&format=json`
        : `https://platform.fatsecret.com/rest/foods/search/v1?search_expression=${encodedQuery}&max_results=${limit}&page_number=${pageIdx}&format=json`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${auth.token}`, Accept: 'application/json' },
    });
    if (!res.ok) return { foods: [], totalHits: 0 };
    const data: any = await res.json();
    if (data?.error) {
      if (Number(data.error.code) === 21) {
        fatSecretIpBlockedUntil = Date.now() + 2 * 60_000;
      }
      console.info(`[FatSecret] Optional search skipped (code ${data.error.code}): ${data.error.message}`);
      return { foods: [], totalHits: 0 };
    }
    const container = auth.tier === 'premier' ? data?.foods_search : data?.foods;
    const rawList = auth.tier === 'premier' ? container?.results?.food : container?.food;
    const arr = Array.isArray(rawList) ? rawList : rawList ? [rawList] : [];
    const foods: NormalizedFood[] = [];
    for (const item of arr) {
      if (auth.tier === 'premier') {
        const sRaw = item?.servings?.serving;
        const serving = Array.isArray(sRaw) ? sRaw[0] : sRaw;
        const mapped = serving
          ? mapFatSecretServing(item, serving, 'usda_search')
          : mapFatSecretBasicFood(item);
        if (mapped) foods.push(mapped);
      } else {
        const mapped = mapFatSecretBasicFood(item);
        if (mapped) foods.push(mapped);
      }
    }
    return { foods, totalHits: Number(container?.total_results) || foods.length };
  } catch {
    return { foods: [], totalHits: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

async function lookupFatSecretByBarcode(
  rawCode: string,
  codeVariants: string[]
): Promise<{ food: NormalizedFood; registry: string; ts: number } | null> {
  const auth = await getFatSecretToken();
  if (!auth || !auth.hasBarcode) return null;
  for (const variant of codeVariants.slice(0, 2)) {
    const padded13 = variant.padStart(13, '0');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const findRes = await fetch(
        `https://platform.fatsecret.com/rest/food/barcode/find-by-id/v1?barcode=${encodeURIComponent(padded13)}&format=json`,
        { signal: controller.signal, headers: { Authorization: `Bearer ${auth.token}` } }
      );
      if (!findRes.ok) continue;
      const findData: any = await findRes.json();
      if (findData?.error) {
        if (Number(findData.error.code) === 21) {
          fatSecretIpBlockedUntil = Date.now() + 2 * 60_000;
        }
        console.info(`[FatSecret] Optional barcode skipped (code ${findData.error.code}): ${findData.error.message}`);
        return null;
      }
      const foodId = findData?.food_id?.value;
      if (!foodId) continue;
      const getRes = await fetch(
        `https://platform.fatsecret.com/rest/food/v4?food_id=${encodeURIComponent(String(foodId))}&format=json`,
        { signal: controller.signal, headers: { Authorization: `Bearer ${auth.token}` } }
      );
      if (!getRes.ok) continue;
      const foodData: any = await getRes.json();
      if (foodData?.error) continue;
      const f = foodData?.food;
      const sRaw = f?.servings?.serving;
      const serving = Array.isArray(sRaw) ? sRaw[0] : sRaw;
      const mapped = mapFatSecretServing(f, serving, 'barcode');
      if (mapped) {
        return {
          food: { ...mapped, barcode: rawCode },
          registry: 'FatSecret Verified Barcode',
          ts: Date.now() - 60 * 86400 * 1000,
        };
      }
    } catch {
      // continue to next variant
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

// ---- Free Keyless Norway Matvaretabellen Official Lab Food Composition API (2,121 English foods, deep micros) ----
interface NorwayCatalogEntry {
  food: NormalizedFood;
  norm: string;
}

let norwayCache: { expiresAt: number; items: NorwayCatalogEntry[] } | null = null;
let norwayLoading: Promise<NorwayCatalogEntry[]> | null = null;

async function loadNorwayFoods(): Promise<NorwayCatalogEntry[]> {
  if (norwayCache && Date.now() < norwayCache.expiresAt) {
    return norwayCache.items;
  }
  if (norwayLoading) return norwayLoading;

  norwayLoading = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('https://www.matvaretabellen.no/api/en/foods.json', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return [];
      const data: any = await res.json();
      const rawFoods: any[] = Array.isArray(data?.foods) ? data.foods : [];
      const entries: NorwayCatalogEntry[] = [];

      for (const f of rawFoods) {
        const name = String(f?.foodName || '').trim();
        if (!name) continue;
        const byId = new Map<string, number>();
        if (Array.isArray(f?.constituents)) {
          for (const c of f.constituents) {
            const id = String(c?.nutrientId || '');
            const q = Number(c?.quantity);
            if (id && Number.isFinite(q) && q >= 0) {
              byId.set(id, q);
            }
          }
        }
        const g1 = (id: string) => round1(byId.get(id) || 0);
        const g2 = (id: string) => round2(byId.get(id) || 0);
        const proteinG = g1('Protein');
        const carbsG = g1('Karbo');
        const fatG = g1('Fett');
        const fiberG = g1('Fiber');
        const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
        const kcalRaw = Number(f?.calories?.quantity);
        const kjRaw = Number(f?.energy?.quantity);
        const calories =
          Number.isFinite(kcalRaw) && kcalRaw > 0
            ? Math.round(kcalRaw)
            : Number.isFinite(kjRaw) && kjRaw > 0
            ? Math.round(kjRaw / 4.184)
            : atwaterCalories;
        if (calories <= 0 && proteinG <= 0 && carbsG <= 0 && fatG <= 0) continue;

        const omegaDirect = byId.get('Omega-3');
        const omegaSum =
          (byId.get('C18:3n-3AlfaLinolensyre') || 0) +
          (byId.get('C20:5n-3Eikosapentaensyre') || 0) +
          (byId.get('C22:5n-3Dokosapentaensyre') || 0) +
          (byId.get('C22:6n-3Dokosaheksaensyre') || 0);
        const omega3G = round2(omegaDirect !== undefined && omegaDirect > 0 ? omegaDirect : omegaSum);

        const rawPortions: any[] = Array.isArray(f?.portions) ? f.portions : [];
        const measures = rawPortions
          .filter((p) => Number(p?.quantity) >= 1 && p?.portionName)
          .slice(0, 4)
          .map((p) => ({
            disseminationText: String(p.portionName).trim(),
            gramWeight: round1(Number(p.quantity)),
          }));

        entries.push({
          norm: normalizeForMatch(name),
          food: {
            id: `no-${String(f.foodId || entries.length)}`,
            name: name.slice(0, 160),
            brand: 'Matvaretabellen Norway (Lab)',
            barcode: '',
            servingLabel: '100 g',
            servingGrams: 100,
            servingOptions: buildServingOptions('100 g', 100, measures),
            source: 'usda_search',
            dataType: 'Nordic Lab (Norway)',
            confidence: 'high',
            verifiedBy: 'Norwegian Food Safety Authority',
            isStaleLabel: false,
            calories,
            atwaterCalories,
            proteinG,
            carbsG,
            fatG,
            fiberG,
            sugarG: g1('Sukker'),
            saturatedFatG: g1('Mettet'),
            cholesterolMg: g1('Kolest'),
            micros: {
              sodiumMg: g1('Na'),
              potassiumMg: g1('K'),
              calciumMg: g1('Ca'),
              ironMg: g1('Fe'),
              vitaminAMcg: g1('Vit A') || g1('Vit A RE'),
              vitaminCMg: g1('Vit C'),
              vitaminDMcg: g1('Vit D'),
              vitaminEMg: g1('Vit E'),
              vitaminKMcg: 0,
              thiaminMg: g2('Vit B1'),
              riboflavinMg: g2('Vit B2'),
              niacinMg: g2('Niacin'),
              pantothenicMg: 0,
              vitaminB6Mg: g2('Vit B6'),
              folateMcg: g1('Folat'),
              vitaminB12Mcg: g2('Vit B12'),
              cholineMg: 0,
              magnesiumMg: g1('Mg'),
              phosphorusMg: g1('P'),
              zincMg: g2('Zn'),
              copperMg: g2('Cu'),
              manganeseMg: 0,
              seleniumMcg: g1('Se'),
              omega3G,
            },
          },
        });
      }
      if (entries.length > 0) {
        norwayCache = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, items: entries };
      }
      return entries;
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
      norwayLoading = null;
    }
  })();

  return norwayLoading;
}

async function queryNorwaySearch(
  query: string,
  limit = 6,
  pageNumber = 1
): Promise<{ foods: NormalizedFood[]; totalHits: number }> {
  const entries = await loadNorwayFoods();
  if (entries.length === 0) return { foods: [], totalHits: 0 };

  const qNorm = normalizeForMatch(query);
  const tokens = getDistinctiveTokens(query);
  if (!qNorm || tokens.length === 0) return { foods: [], totalHits: 0 };

  const scored: Array<{ food: NormalizedFood; score: number }> = [];
  for (const e of entries) {
    let matched = 0;
    let score = 0;
    if (e.norm === qNorm) score += 140;
    else if (e.norm.startsWith(qNorm)) score += 70;
    else if (e.norm.includes(qNorm)) score += 45;
    for (const t of tokens) {
      if (e.norm.includes(t)) {
        matched++;
        score += 25;
      }
    }
    if (matched === 0) continue;
    if (matched / tokens.length < 0.6) continue;
    if (matched === tokens.length) score += 40;
    scored.push({ food: e.food, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const start = (pageNumber - 1) * limit;
  return {
    foods: scored.slice(start, start + limit).map((s) => s.food),
    totalHits: scored.length,
  };
}

// ---- Helper: Internal unified mega-search across all live food & supplement databases in parallel ----
async function performUnifiedFoodSearch(
  query: string,
  filter: string,
  page = 1
): Promise<{
  foods: NormalizedFood[];
  totalHits: number;
  usdaCount: number;
  cnfCount: number;
  swedenCount: number;
  norwayCount: number;
  dsldCount: number;
  fatSecretCount: number;
  openFoodFactsCount: number;
  usOffCount: number;
  ukOffCount: number;
  caOffCount: number;
  frOffCount: number;
  esOffCount: number;
  offV2Count: number;
  warning?: string;
}> {
  let includeUsdaCore = true;
  let includeUsdaBranded = true;
  let includeCnf = true;
  let includeSweden = true;
  let includeNorway = true;
  let includeDsld = true;
  let includeOff = true;
  let includeUsOff = true;
  let includeRegionalEu = true;

  if (filter === 'whole') {
    includeUsdaBranded = false;
    includeDsld = false;
    includeOff = false;
    includeUsOff = false;
    includeRegionalEu = false;
  } else if (filter === 'branded') {
    includeUsdaCore = false;
    includeCnf = false;
    includeSweden = false;
    includeNorway = false;
  } else if (filter === 'supplements') {
    includeUsdaCore = false;
    includeCnf = false;
    includeSweden = false;
    includeNorway = false;
    includeRegionalEu = false;
    includeOff = false;
    includeUsOff = false;
  } else if (filter === 'global') {
    includeUsdaCore = false;
    includeUsdaBranded = false;
    includeDsld = false;
    includeUsOff = false;
  }

  const queryVariants = expandFoodSearchQueries(query);
  const coreVariants = includeUsdaCore ? queryVariants.slice(0, 2) : [];
  const brandedVariants = includeUsdaBranded ? queryVariants.slice(0, 2) : [];

  const [
    usdaCoreOutcomes,
    usdaBrandedOutcomes,
    cnfOutcome,
    swedenOutcome,
    norwayOutcome,
    dsldOutcome,
    fatSecretOutcome,
    offOutcome,
    offV2Outcome,
    usOffOutcome,
    ukOffOutcome,
    caOffOutcome,
    frOffOutcome,
    esOffOutcome,
  ] = await Promise.all([
    Promise.all(
      coreVariants.map((qv) =>
        queryUsdaSearch(qv, ['Foundation', 'SR Legacy', 'Survey (FNDDS)', 'Experimental'], 30, page)
      )
    ),
    Promise.all(brandedVariants.map((qv) => queryUsdaSearch(qv, ['Branded'], 40, page))),
    includeCnf ? queryCnfSearch(query, 8, page) : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeSweden ? querySwedenSearch(query, 6, page) : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeNorway ? queryNorwaySearch(query, 6, page) : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeDsld
      ? queryDsldSearch(query, filter === 'supplements' ? 14 : 8, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    filter === 'supplements'
      ? Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 })
      : queryFatSecretSearch(query, 15, page),
    includeOff
      ? queryOpenFoodFactsSearch(query, 50, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeOff
      ? queryOpenFoodFactsV2Search(query, 40, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeUsOff
      ? queryUsOpenFoodFactsSearch(query, 30, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeRegionalEu
      ? queryUkOpenFoodFactsSearch(query, 24, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeRegionalEu || filter === 'branded'
      ? queryCaOpenFoodFactsSearch(query, 20, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeRegionalEu
      ? queryFrOpenFoodFactsSearch(query, 20, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
    includeRegionalEu
      ? queryEsOpenFoodFactsSearch(query, 20, page)
      : Promise.resolve({ foods: [] as NormalizedFood[], totalHits: 0 }),
  ]);

  const usdaFoods = [...usdaCoreOutcomes, ...usdaBrandedOutcomes].flatMap((o) => o.foods);
  const usdaTotalHits =
    usdaCoreOutcomes.reduce((max, o) => Math.max(max, o.totalHits), 0) +
    usdaBrandedOutcomes.reduce((max, o) => Math.max(max, o.totalHits), 0);
  const usdaWarning = [...usdaCoreOutcomes, ...usdaBrandedOutcomes].find((o) => o.warning)?.warning;

  const deduped = new Map<string, NormalizedFood>();
  for (const item of [
    ...usdaFoods,
    ...cnfOutcome.foods,
    ...swedenOutcome.foods,
    ...norwayOutcome.foods,
    ...fatSecretOutcome.foods,
    ...dsldOutcome.foods,
    ...usOffOutcome.foods,
    ...caOffOutcome.foods,
    ...ukOffOutcome.foods,
    ...frOffOutcome.foods,
    ...esOffOutcome.foods,
    ...offOutcome.foods,
    ...offV2Outcome.foods,
  ]) {
    const key = item.barcode
      ? `bc:${item.barcode}`
      : `${normalizeForMatch(item.name)}:${normalizeForMatch(item.brand)}:${Math.round(item.calories)}`;
    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, item);
      continue;
    }
    if (item.barcode) {
      const existingTs = parseLabelTimestamp(existing.labelDate).ts;
      const candidateTs = parseLabelTimestamp(item.labelDate).ts;
      if (candidateTs - existingTs > 90 * 86400 * 1000) {
        deduped.set(key, item);
      }
    }
  }

  let merged = Array.from(deduped.values());

  // Automatically supplement restaurant/ultra-niche queries when static databases return <2 strong exact matches
  if (filter === 'all' && page === 1) {
    const strongCount = merged.filter((f) => {
      const rel = evaluateFoodRelevance(f, query);
      return rel.coverage >= 0.85 && !rel.hasDerivativePenalty && rel.score >= 45;
    }).length;
    if (strongCount < 2) {
      const liveExtras = await queryLiveMenuAndNicheFallback(query);
      for (const extra of liveExtras) {
        const key = `${normalizeForMatch(extra.name)}:${normalizeForMatch(extra.brand)}:${Math.round(extra.calories)}`;
        if (!deduped.has(key)) deduped.set(key, extra);
      }
      merged = Array.from(deduped.values());
    }
  }

  merged.sort((a, b) => scoreFoodMatch(b, query) - scoreFoodMatch(a, query));

  return {
    foods: merged.slice(0, 120),
    totalHits:
      usdaTotalHits +
      cnfOutcome.totalHits +
      swedenOutcome.totalHits +
      norwayOutcome.totalHits +
      dsldOutcome.totalHits +
      fatSecretOutcome.totalHits +
      offOutcome.totalHits +
      offV2Outcome.totalHits +
      usOffOutcome.totalHits +
      ukOffOutcome.totalHits +
      caOffOutcome.totalHits +
      frOffOutcome.totalHits +
      esOffOutcome.totalHits,
    usdaCount: usdaFoods.length,
    cnfCount: cnfOutcome.foods.length,
    swedenCount: swedenOutcome.foods.length,
    norwayCount: norwayOutcome.foods.length,
    dsldCount: dsldOutcome.foods.length,
    fatSecretCount: fatSecretOutcome.foods.length,
    openFoodFactsCount: offOutcome.foods.length + offV2Outcome.foods.length,
    usOffCount: usOffOutcome.foods.length,
    ukOffCount: ukOffOutcome.foods.length,
    caOffCount: caOffOutcome.foods.length,
    frOffCount: frOffOutcome.foods.length,
    esOffCount: esOffOutcome.foods.length,
    offV2Count: offV2Outcome.foods.length,
    warning: usdaWarning,
  };
}

// ---- Shared Unified Search Handler ----
async function handleUnifiedFoodSearch(req: Request, res: Response) {
  try {
    const query = String(req.query.query || '').trim();
    const filter = String(req.query.filter || 'all').toLowerCase();
    const page = Math.max(1, Math.min(20, Number(req.query.page) || 1));

    if (!query || query.length < 2) {
      res.status(400).json({ error: 'Please enter at least 2 characters to search.' });
      return;
    }

    const result = await performUnifiedFoodSearch(query, filter, page);

    res.json({
      foods: result.foods,
      totalHits: result.totalHits,
      sourcesQueried: {
        usdaCount: result.usdaCount,
        cnfCount: result.cnfCount,
        swedenCount: result.swedenCount,
        norwayCount: result.norwayCount,
        dsldCount: result.dsldCount,
        fatSecretCount: result.fatSecretCount,
        openFoodFactsCount: result.openFoodFactsCount,
        usOffCount: result.usOffCount,
        ukOffCount: result.ukOffCount,
        caOffCount: result.caOffCount,
        frOffCount: result.frOffCount,
        esOffCount: result.esOffCount,
        offV2Count: result.offV2Count,
      },
      warning: result.warning || null,
      page,
    });
  } catch (err: any) {
    console.error('Unified food search error:', err);
    res.status(500).json({ error: 'Failed to search nutrition databases.' });
  }
}

// ---- API: Unified Multi-Database Food Search (USDA + OpenFoodFacts) ----
app.get('/api/foods/search', handleUnifiedFoodSearch);
// Keep legacy endpoint working seamlessly
app.get('/api/usda/search', handleUnifiedFoodSearch);

// ---- Helper: Fetch single USDA FDC item detail for exact printed FDA labelNutrients ----
async function fetchUsdaDetail(fdcId: string | number): Promise<any | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(
      `https://api.nal.usda.gov/fdc/v1/food/${encodeURIComponent(String(fdcId))}?api_key=${encodeURIComponent(USDA_API_KEY)}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// ---- Helper: Live Google Search Grounded Nutrition Verification for stale/missing barcodes ----
async function verifyBarcodeWithGoogleSearch(
  rawCode: string,
  codeVariants: string[],
  hintName?: string,
  hintBrand?: string
): Promise<NormalizedFood | null> {
  if (!process.env.GEMINI_API_KEY) return null;
  try {
    const productClue = [hintBrand, hintName].filter(Boolean).join(' ').trim();
    const grounded = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Look up the CURRENT 2025/2026 official packaging Nutrition Facts for the commercial food or beverage matching this UPC/EAN barcode (check official manufacturer SmartLabel, brand site, Target, Walmart, or retailer listings). Manufacturers often reformulate products (e.g., pancake mixes, batters, cereals, bars, drinks)—always prefer the NEWEST official packaging values over outdated database entries. Clearly distinguish "dry mix" vs "as prepared". If you cannot find the exact product nutrition facts, reply NOT_FOUND.',
          input: `Find the most up-to-date current packaging Nutrition Facts (serving size, serving grams, calories, protein, carbs, fat, fiber, sugars, saturated fat, cholesterol, sodium, calcium, iron, potassium, vitamin D) for UPC/EAN barcode ${rawCode} (variants: ${codeVariants.join(', ')})${productClue ? ` — product hint: "${productClue}"` : ''}.`,
          tools: [{ type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
      0,
      14000
    );

    const searchNotes = grounded.output_text?.trim() || '';
    const citations = extractCitations(grounded.steps);
    if (!searchNotes || searchNotes.includes('NOT_FOUND')) return null;

    const structured = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Convert the provided current retail Nutrition Facts research into the exact JSON schema (1 item). Preserve exact label calories and macros. Set unknown micronutrients to 0. Note in "reasoning" whether values are for the current packaging/dry mix vs prepared.',
          input: `Barcode: ${rawCode}\nResearch notes:\n${searchNotes}`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: nutritionJsonSchema,
          },
          generation_config: { thinking_level: 'low' },
        }),
      1,
      14000
    );

    const rawJson = structured.output_text?.trim();
    if (!rawJson) return null;
    const parsed = JSON.parse(rawJson);
    const first = Array.isArray(parsed.items) ? parsed.items[0] : null;
    if (!first || !first.name) return null;

    const servingGrams = round1(Number(first.servingGrams) || 100);
    const servingLabel = String(first.servingLabel || `${Math.round(servingGrams)} g`).slice(0, 80);
    const proteinG = round1(Number(first.proteinG) || 0);
    const carbsG = round1(Number(first.carbsG) || 0);
    const fatG = round1(Number(first.fatG) || 0);
    const fiberG = round1(Number(first.fiberG) || 0);
    const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
    const rawCal = Math.round(Math.max(0, Number(first.calories) || 0));

    return {
      id: `web-bc-${rawCode}`,
      name: String(first.name).trim().slice(0, 160),
      brand: String(first.brand || hintBrand || '').trim().slice(0, 120),
      barcode: rawCode,
      servingLabel,
      servingGrams,
      servingOptions: buildServingOptions(servingLabel, servingGrams),
      source: 'barcode',
      dataType: 'Web-Verified Current Label',
      confidence: citations.length > 0 ? 'high' : 'medium',
      verifiedBy: citations.length > 0 ? 'Live Retail Web Check' : 'AI Web Check',
      labelDate: new Date().toISOString().slice(0, 10),
      isStaleLabel: false,
      sources: citations,
      reasoning: String(first.reasoning || 'Verified against latest retail packaging data.').slice(0, 180),
      calories: rawCal > 0 ? rawCal : atwaterCalories,
      atwaterCalories,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      sugarG: round1(Number(first.sugarG) || 0),
      saturatedFatG: round1(Number(first.saturatedFatG) || 0),
      cholesterolMg: round1(Number(first.cholesterolMg) || 0),
      micros: {
        sodiumMg: round1(Number(first.sodiumMg) || 0),
        potassiumMg: round1(Number(first.potassiumMg) || 0),
        calciumMg: round1(Number(first.calciumMg) || 0),
        ironMg: round1(Number(first.ironMg) || 0),
        vitaminAMcg: round1(Number(first.vitaminAMcg) || 0),
        vitaminCMg: round1(Number(first.vitaminCMg) || 0),
        vitaminDMcg: round1(Number(first.vitaminDMcg) || 0),
        vitaminEMg: round1(Number(first.vitaminEMg) || 0),
        vitaminKMcg: round1(Number(first.vitaminKMcg) || 0),
        thiaminMg: round2(Number(first.thiaminMg) || 0),
        riboflavinMg: round2(Number(first.riboflavinMg) || 0),
        niacinMg: round2(Number(first.niacinMg) || 0),
        pantothenicMg: round2(Number(first.pantothenicMg) || 0),
        vitaminB6Mg: round2(Number(first.vitaminB6Mg) || 0),
        folateMcg: round1(Number(first.folateMcg) || 0),
        vitaminB12Mcg: round2(Number(first.vitaminB12Mcg) || 0),
        cholineMg: round1(Number(first.cholineMg) || 0),
        magnesiumMg: round1(Number(first.magnesiumMg) || 0),
        phosphorusMg: round1(Number(first.phosphorusMg) || 0),
        zincMg: round2(Number(first.zincMg) || 0),
        copperMg: round2(Number(first.copperMg) || 0),
        manganeseMg: round2(Number(first.manganeseMg) || 0),
        seleniumMcg: round1(Number(first.seleniumMcg) || 0),
        omega3G: round2(Number(first.omega3G) || 0),
      },
    };
  } catch (e) {
    console.warn('Web-grounded barcode verification error:', e);
    return null;
  }
}

// ---- API: Barcode Lookup (Freshness-Ranked USDA Detail + OpenFoodFacts Mirrors + Live Web Verification) ----
app.get('/api/usda/barcode/:code', async (req: Request, res: Response) => {
  try {
    const rawCode = String(req.params.code || '').replace(/[^0-9]/g, '');
    const aiFallback = req.query.aiFallback === '1';
    const refreshLatest = req.query.refreshLatest === '1';
    if (rawCode.length < 6 || rawCode.length > 18) {
      res.status(400).json({ error: 'Please enter a valid UPC/EAN barcode (6–18 digits).' });
      return;
    }

    const codeVariants = getBarcodeVariants(rawCode);
    const barcodeCacheKey = `bc2:${rawCode}`;
    if (!aiFallback && !refreshLatest) {
      const cached = getCached<{
        food: NormalizedFood;
        registry: string;
        alternates?: NormalizedFood[];
      }>(barcodeCacheKey);
      if (cached) {
        res.json(cached);
        return;
      }
    }

    const offMirrors = [
      'world.openfoodfacts.org',
      'us.openfoodfacts.org',
      'ca.openfoodfacts.org',
      'uk.openfoodfacts.org',
      'fr.openfoodfacts.org',
      'es.openfoodfacts.org',
      'de.openfoodfacts.org',
    ];

    // Query USDA Branded, OpenFoodFacts Mirrors, Search-a-licious, NIH DSLD, AND optional FatSecret IN PARALLEL
    const [usdaOutcome, offMirrorCandidate, salCandidate, dsldCandidate, fatSecretCandidate] = aiFallback
      ? [null, null, null, null, null]
      : await Promise.all([
          // 1. USDA FoodData Central Branded Foods (fetch 25, sort newest modifiedDate/publicationDate, hydrate top 2 for exact labelNutrients)
          (async (): Promise<{
            primary: { food: NormalizedFood; registry: string; ts: number };
            extraAlternates: NormalizedFood[];
          } | null> => {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5500);
            try {
              const usdaRes = await fetch(
                `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(USDA_API_KEY)}`,
                {
                  method: 'POST',
                  signal: controller.signal,
                  headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    query: rawCode,
                    dataType: ['Branded'],
                    pageSize: 25,
                  }),
                }
              );
              if (!usdaRes.ok) return null;
              const usdaData: any = await usdaRes.json();
              const exactMatches = (usdaData.foods || []).filter((f: any) => {
                const gtin = String(f.gtinUpc || '').replace(/[^0-9]/g, '');
                return codeVariants.some((v) => gtin === v);
              });
              if (exactMatches.length === 0) return null;

              // Always rank by newest formulation date & FDC ID rather than arbitrary first array item
              exactMatches.sort((a: any, b: any) => {
                const ta = getUsdaTimestamp(a).ts;
                const tb = getUsdaTimestamp(b).ts;
                if (tb !== ta) return tb - ta;
                return (Number(b.fdcId) || 0) - (Number(a.fdcId) || 0);
              });

              const topMatches = exactMatches.slice(0, 2) as any[];
              const hydratedList = await Promise.all(topMatches.map((m) => fetchUsdaDetail(m.fdcId)));
              const mappedList: Array<{ food: NormalizedFood; registry: string; ts: number }> = topMatches.map(
                (summary, idx) => {
                  const hydrated = hydratedList[idx];
                  const raw = hydrated || summary;
                  return {
                    food: {
                      ...mapUsdaFood(raw, 'barcode'),
                      confidence: 'high' as const,
                      verifiedBy: hydrated ? 'USDA Branded Label' : 'USDA Branded Database',
                    },
                    registry: 'USDA FoodData Central',
                    ts: getUsdaTimestamp(raw).ts,
                  };
                }
              );

              mappedList.sort((a, b) => b.ts - a.ts);
              const primary = mappedList[0];
              const second = mappedList[1];
              const extraAlternates =
                second &&
                (Math.abs(second.food.calories - primary.food.calories) >= 5 ||
                  Math.abs(second.food.proteinG - primary.food.proteinG) >= 1)
                  ? [second.food]
                  : [];

              return { primary, extraAlternates };
            } catch (e) {
              console.warn('USDA barcode lookup failed:', e);
              return null;
            } finally {
              clearTimeout(timeout);
            }
          })(),

          // 2. OpenFoodFacts Global + Regional Mirrors IN PARALLEL (zero sequential stall)
          (async (): Promise<{ food: NormalizedFood; registry: string; ts: number } | null> => {
            const primaryCandidates = codeVariants.slice(0, 2);
            const tasks = primaryCandidates.flatMap((candidate) =>
              offMirrors.map(async (host) => {
                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 4500);
                try {
                  const offRes = await fetch(
                    `https://${host}/api/v2/product/${encodeURIComponent(candidate)}.json`,
                    {
                      signal: controller.signal,
                      headers: {
                        Accept: 'application/json',
                        'User-Agent': 'VitaVenture-CalorieTracker/2.0 (https://vitaventure.app)',
                      },
                    }
                  );
                  if (offRes.ok) {
                    const offData: any = await offRes.json();
                    if (offData.status === 1 && offData.product) {
                      const ts = parseLabelTimestamp(
                        offData.product.last_modified_t || offData.product.created_t
                      ).ts;
                      return { product: offData.product, host, ts };
                    }
                  }
                } catch {
                  // mirror missed or timed out
                } finally {
                  clearTimeout(timeout);
                }
                return null;
              })
            );
            const hits = (await Promise.all(tasks)).filter(
              (h): h is { product: any; host: string; ts: number } => Boolean(h)
            );
            if (hits.length === 0) return null;
            hits.sort((a, b) => b.ts - a.ts);
            const found = hits[0];
            const registryLabel = found.host.startsWith('us.')
              ? 'OpenFoodFacts US Retail'
              : found.host.startsWith('uk.')
              ? 'OpenFoodFacts UK'
              : 'OpenFoodFacts (5M+ Global)';
            const mapped = mapOpenFoodFactsProduct(found.product, rawCode);
            return {
              food: {
                ...mapped,
                confidence: 'high' as const,
                verifiedBy: registryLabel,
              },
              registry: registryLabel,
              ts: found.ts,
            };
          })(),

          // 3. OpenFoodFacts Search-a-licious
          (async (): Promise<{ food: NormalizedFood; registry: string; ts: number } | null> => {
            try {
              const salOutcome = await queryOpenFoodFactsSearch(rawCode, 6, 1);
              const exactSal = salOutcome.foods.find((f) => {
                const fc = String(f.barcode || '').replace(/[^0-9]/g, '');
                return codeVariants.some((v) => fc === v);
              });
              if (!exactSal) return null;
              return {
                food: {
                  ...exactSal,
                  barcode: rawCode,
                  source: 'barcode' as const,
                  confidence: 'high' as const,
                  verifiedBy: 'OpenFoodFacts',
                },
                registry: 'OpenFoodFacts Search',
                ts: parseLabelTimestamp(exactSal.labelDate).ts,
              };
            } catch {
              return null;
            }
          })(),

          // 4. NIH Dietary Supplement Label Database (covers 214K+ proteins, vitamins & supplements)
          lookupDsldByBarcode(rawCode, codeVariants),

          // 5. Optional FatSecret Verified Barcode lookup (+2.3M foods when FATSECRET credentials are set)
          lookupFatSecretByBarcode(rawCode, codeVariants),
        ]);

    const usdaCandidate = usdaOutcome ? usdaOutcome.primary : null;
    const extraUsdaAlternates = usdaOutcome ? usdaOutcome.extraAlternates : [];

    // Rank DB records strictly by newest timestamp (preferring USDA detail on close tie)
    const dbCandidates = [
      usdaCandidate,
      fatSecretCandidate,
      offMirrorCandidate,
      dsldCandidate,
      salCandidate,
    ].filter((c): c is { food: NormalizedFood; registry: string; ts: number } => Boolean(c));
    dbCandidates.sort((a, b) => {
      if (Math.abs(b.ts - a.ts) > 90 * 86400 * 1000) return b.ts - a.ts;
      if (a.registry.startsWith('USDA') && !b.registry.startsWith('USDA')) return -1;
      if (b.registry.startsWith('USDA') && !a.registry.startsWith('USDA')) return 1;
      return b.ts - a.ts;
    });

    const bestDb = dbCandidates[0] || null;
    const dbAtwaterGap =
      bestDb && bestDb.food.calories > 0 && bestDb.food.atwaterCalories !== undefined
        ? Math.abs(bestDb.food.calories - bestDb.food.atwaterCalories)
        : 0;
    const dbHasCalorieAnomaly = Boolean(
      bestDb &&
        bestDb.food.calories > 0 &&
        dbAtwaterGap > Math.max(45, bestDb.food.calories * 0.22)
    );
    const dbIsStale = bestDb ? Boolean(bestDb.food.isStaleLabel) : false;

    // 6. Auto-verify via Live Web Grounding if user requested refreshLatest, aiFallback, DB record is >12mo old, or Atwater macro check flags a mismatch
    let webVerified: NormalizedFood | null = null;
    if (
      process.env.GEMINI_API_KEY &&
      (aiFallback || refreshLatest || (bestDb && (dbIsStale || dbHasCalorieAnomaly)))
    ) {
      webVerified = await verifyBarcodeWithGoogleSearch(
        rawCode,
        codeVariants,
        bestDb?.food.name,
        bestDb?.food.brand
      );
    }

    if (webVerified && (aiFallback || refreshLatest || !bestDb || dbIsStale || dbHasCalorieAnomaly)) {
      const alternates = [...dbCandidates.map((c) => c.food), ...extraUsdaAlternates];
      const payload = {
        food: webVerified,
        registry: 'Live Web-Verified Current Label',
        alternates,
      };
      setCached(barcodeCacheKey, payload, 6 * 60 * 60 * 1000);
      res.json(payload);
      return;
    }

    if (bestDb) {
      const alternates = [
        ...dbCandidates.slice(1).map((c) => c.food),
        ...extraUsdaAlternates,
        ...(webVerified ? [webVerified] : []),
      ];
      const payload = {
        food: bestDb.food,
        registry: bestDb.registry,
        alternates,
      };
      // Cache fresh entries for 2h, unverified stale DB entries for 15m so retries can catch web updates
      setCached(barcodeCacheKey, payload, dbIsStale || dbHasCalorieAnomaly ? 15 * 60 * 1000 : 2 * 60 * 60 * 1000);
      res.json(payload);
      return;
    }

    res.status(404).json({
      error: aiFallback
        ? `Could not verify barcode ${rawCode} on the web either. Tap "Snap Label" to read your box directly with AI.`
        : `Barcode ${rawCode} was not found in USDA FoodData Central or OpenFoodFacts.`,
      canTryAiFallback: !aiFallback,
    });
  } catch (err: any) {
    console.error('Barcode lookup error:', err);
    res.status(500).json({ error: 'Barcode lookup failed. Please try again.' });
  }
});

// ---- Retry helper for transient Gemini API glitches ----
async function callWithRetry<T>(fn: () => Promise<T>, retries = 1, timeoutMs = 60000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fn(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          const timeoutErr: any = new Error('AI request timed out.');
          timeoutErr.status = 504;
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } catch (err: any) {
    const status = Number(err?.status || 0);
    const transient = status === 0 || status === 429 || (status >= 500 && status !== 504);
    if (retries > 0 && transient) {
      await new Promise((r) => setTimeout(r, 700));
      return callWithRetry(fn, retries - 1, timeoutMs);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---- API: Gemini AI Text & Photo Nutrition Analyzer ----
const previousItemSchema = z.object({
  name: z.string().max(160),
  brand: z.string().max(120).optional(),
  servingLabel: z.string().max(80),
  servingGrams: z.number().nonnegative(),
  calories: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  fatG: z.number().nonnegative(),
  fiberG: z.number().nonnegative().optional(),
  sugarG: z.number().nonnegative().optional(),
  saturatedFatG: z.number().nonnegative().optional(),
  cholesterolMg: z.number().nonnegative().optional(),
});

const analyzeSchema = z.object({
  text: z.string().max(1000).optional().default(''),
  imageBase64: z.string().max(9_000_000).optional(),
  mimeType: z.string().max(80).optional(),
  unitSystem: z.enum(['imperial', 'metric']).optional().default('imperial'),
  mode: z.enum(['auto', 'meal', 'label', 'niche']).optional().default('auto'),
  useWebSearch: z.boolean().optional().default(true),
  refinement: z.string().max(400).optional(),
  previousItems: z.array(previousItemSchema).max(20).optional(),
});

const nutritionJsonSchema = {
  type: 'object',
  properties: {
    summaryTitle: { type: 'string', description: 'Short descriptive name for the meal.' },
    confidenceNote: { type: 'string', description: 'Brief note on portion assumptions.' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          brand: { type: 'string' },
          servingLabel: { type: 'string' },
          servingGrams: { type: 'number' },
          calories: { type: 'number' },
          proteinG: { type: 'number' },
          carbsG: { type: 'number' },
          fatG: { type: 'number' },
          fiberG: { type: 'number' },
          sugarG: { type: 'number' },
          saturatedFatG: { type: 'number' },
          cholesterolMg: { type: 'number' },
          sodiumMg: { type: 'number' },
          potassiumMg: { type: 'number' },
          calciumMg: { type: 'number' },
          ironMg: { type: 'number' },
          vitaminAMcg: { type: 'number' },
          vitaminCMg: { type: 'number' },
          vitaminDMcg: { type: 'number' },
          vitaminEMg: { type: 'number' },
          vitaminKMcg: { type: 'number' },
          thiaminMg: { type: 'number' },
          riboflavinMg: { type: 'number' },
          niacinMg: { type: 'number' },
          pantothenicMg: { type: 'number' },
          vitaminB6Mg: { type: 'number' },
          folateMcg: { type: 'number' },
          vitaminB12Mcg: { type: 'number' },
          cholineMg: { type: 'number' },
          magnesiumMg: { type: 'number' },
          phosphorusMg: { type: 'number' },
          zincMg: { type: 'number' },
          copperMg: { type: 'number' },
          manganeseMg: { type: 'number' },
          seleniumMcg: { type: 'number' },
          omega3G: { type: 'number' },
          reasoning: { type: 'string', description: 'Brief basis for portion & macro estimate (e.g. cooked weight, oil).' },
        },
        required: [
          'name', 'servingLabel', 'servingGrams', 'calories', 'proteinG', 'carbsG', 'fatG',
          'fiberG', 'sugarG', 'saturatedFatG', 'cholesterolMg', 'sodiumMg', 'potassiumMg',
          'calciumMg', 'ironMg', 'vitaminAMcg', 'vitaminCMg', 'vitaminDMcg', 'vitaminEMg',
          'vitaminKMcg', 'thiaminMg', 'riboflavinMg', 'niacinMg', 'pantothenicMg', 'vitaminB6Mg',
          'folateMcg', 'vitaminB12Mcg', 'cholineMg', 'magnesiumMg', 'phosphorusMg', 'zincMg',
          'copperMg', 'manganeseMg', 'seleniumMcg', 'omega3G'
        ],
      },
    },
  },
  required: ['summaryTitle', 'confidenceNote', 'items'],
};

// ---- API: AI Barcode Digit Reader (fallback when camera/file barcode bars are blurry or curved) ----
const readBarcodeSchema = z.object({
  imageBase64: z.string().min(100).max(9_000_000),
  mimeType: z.string().max(80).optional(),
});

app.post('/api/ai/read-barcode', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.' });
      return;
    }
    const parsed = readBarcodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please upload a valid barcode image.' });
      return;
    }
    const cleanBase64 = parsed.data.imageBase64.replace(/^data:[^;]+;base64,/, '');
    const allowedMime =
      parsed.data.mimeType && ['image/jpeg', 'image/png', 'image/webp', 'image/heic'].includes(parsed.data.mimeType)
        ? parsed.data.mimeType
        : 'image/jpeg';

    const interaction = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Extract the UPC, EAN, or GTIN barcode digits printed below the barcode bars in this photo. Return ONLY JSON with field "barcode" (digits only, empty string if unreadable) and "productHint" (short visible brand/product name if readable, else empty string).',
          input: [
            { type: 'image', mime_type: allowedMime, data: cleanBase64 },
            { type: 'text', text: 'Read the exact UPC/EAN barcode digits (and brand/product name if visible) in this photo.' },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                barcode: { type: 'string' },
                productHint: { type: 'string' },
              },
              required: ['barcode', 'productHint'],
            },
          },
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
      1,
      15000
    );

    const raw = interaction.output_text?.trim() || '{}';
    const data = JSON.parse(raw);
    const barcode = String(data.barcode || '').replace(/[^0-9]/g, '').slice(0, 18);
    const productHint = String(data.productHint || '').trim().slice(0, 120);
    res.json({ barcode, productHint });
  } catch (err: any) {
    console.error('AI read-barcode error:', err);
    res.status(err?.status === 504 ? 504 : 500).json({
      error: 'Could not read the barcode digits from that photo.',
    });
  }
});

app.post('/api/ai/analyze-food', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.' });
      return;
    }

    const parsed = analyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid input payload for food analysis.' });
      return;
    }

    const { text, imageBase64, mimeType, unitSystem, mode, useWebSearch, refinement, previousItems } = parsed.data;
    const trimmedText = text.trim();
    const trimmedRefinement = (refinement || '').trim();
    if (!trimmedText && !imageBase64 && (!trimmedRefinement || !previousItems?.length)) {
      res.status(400).json({ error: 'Please provide a meal description or upload a food photo.' });
      return;
    }

    const isPhoto = Boolean(imageBase64);
    const isLabelScan = mode === 'label' && isPhoto;
    const isRefinement = Boolean(trimmedRefinement && previousItems && previousItems.length > 0);
    const shouldLookupDbs = !isRefinement && !isPhoto && trimmedText.length >= 2;
    const shouldGroundWithWeb = !isRefinement && !isPhoto && (useWebSearch || mode === 'niche') && trimmedText.length >= 2;

    let groundedResearch = '';
    let citations: SourceCitation[] = [];
    let matchedDbContext = '';
    let dbContextCount = 0;

    // Stage 1: Check REAL USDA FoodData Central + OpenFoodFacts 5M database FIRST (~0.8s)
    const dbOutcome = shouldLookupDbs
      ? await performUnifiedFoodSearch(trimmedText, 'all', 1).catch(() => null)
      : null;

    if (dbOutcome && dbOutcome.foods.length > 0) {
      const relevantDbItems = dbOutcome.foods
        .map((food) => ({ food, rel: evaluateFoodRelevance(food, trimmedText) }))
        .filter((r) => r.rel.coverage >= 0.65 && !r.rel.hasDerivativePenalty && r.rel.score > 15)
        .slice(0, 6)
        .map(({ food }) => ({
          source: food.dataType || 'Database',
          name: food.name,
          brand: food.brand,
          servingLabel: food.servingLabel,
          servingGrams: food.servingGrams,
          calories: food.calories,
          proteinG: food.proteinG,
          carbsG: food.carbsG,
          fatG: food.fatG,
          fiberG: food.fiberG,
          sugarG: food.sugarG,
          saturatedFatG: food.saturatedFatG,
          cholesterolMg: food.cholesterolMg,
          sodiumMg: food.micros.sodiumMg,
          calciumMg: food.micros.calciumMg,
          potassiumMg: food.micros.potassiumMg,
          ironMg: food.micros.ironMg,
        }));
      if (relevantDbItems.length > 0) {
        dbContextCount = relevantDbItems.length;
        matchedDbContext = JSON.stringify(relevantDbItems, null, 0);
      }
    }

    // Run live Google Search whenever user requested Niche mode OR database had no exact direct hit
    if (shouldGroundWithWeb && (mode === 'niche' || dbContextCount === 0)) {
      const webOutcome = await callWithRetry(
        () =>
          ai.interactions.create({
            model: 'gemini-helium',
            system_instruction:
              'You are a fast, precise nutrition researcher. Search for verified CURRENT 2025/2026 Nutrition Facts (official brand/restaurant menus, USDA FoodData Central, OpenFoodFacts, or authentic recipe nutrition data) for every specific food requested — never substitute a simpler generic food (e.g. Jollof rice != plain rice; 2% ultrafiltered milk != regular 2% milk). Be concise and cite exact kcal, protein, carbs, fat, fiber, sugars, saturated fat, cholesterol, and vitamins/minerals per serving.',
            input: `Exact Nutrition Facts (serving weight, macros, micros) for: "${trimmedText}".`,
            tools: [{ type: 'google_search' }],
            generation_config: { thinking_level: 'low' },
            store: false,
          }),
        0,
        11000
      ).catch((groundErr) => {
        console.warn('Web grounding skipped/timed out, using DB + direct AI nutrition engine:', groundErr?.message || groundErr);
        return null;
      });
      if (webOutcome) {
        groundedResearch = webOutcome.output_text?.trim() || '';
        citations = extractCitations(webOutcome.steps);
      }
    }

    const unitPref = unitSystem === 'imperial' ? 'oz/cups/tbsp plus grams in parentheses' : 'grams/ml plus household unit';
    const systemInstruction = isLabelScan
      ? `You are an OCR-grade FDA Nutrition Facts label and ingredient reader.
Extract every printed value EXACTLY as shown on the label: serving size (servingLabel and servingGrams), calories, proteinG, carbsG, fatG, fiberG, sugarG, saturatedFatG, cholesterolMg, sodiumMg, potassiumMg, calciumMg, ironMg, vitaminAMcg, vitaminCMg, vitaminDMcg, vitaminEMg, vitaminKMcg, thiaminMg, riboflavinMg, niacinMg, pantothenicMg, vitaminB6Mg, folateMcg, vitaminB12Mcg, cholineMg, magnesiumMg, phosphorusMg, zincMg, copperMg, manganeseMg, seleniumMcg, omega3G (set unprinted micronutrients to 0).
If the label has dual columns (e.g., "Mix" / "Dry" vs "As Prepared" / "Per 2 Pancakes"), default to the "Per Serving (Mix / Dry)" or explicitly state which column was extracted in servingLabel and reasoning (preferring what the user's note asks for).
Convert %DV values carefully using FDA Daily Values (Calcium 1300mg, Iron 18mg, Potassium 4700mg, Vitamin D 20mcg, Vitamin A 900mcg, Vitamin C 90mg, Vitamin E 15mg, Vitamin K 120mcg, Thiamin 1.2mg, Riboflavin 1.3mg, Niacin 16mg, Pantothenic Acid 5mg, Vitamin B6 1.7mg, Folate 400mcg DFE, Vitamin B12 2.4mcg, Choline 550mg, Magnesium 420mg, Phosphorus 1250mg, Zinc 11mg, Copper 0.9mg, Manganese 2.3mg, Selenium 55mcg) when absolute mg/mcg are omitted.
If only 1 packaged item/label is shown, return 1 item with exact brand and product name. Use non-negative numbers only.`
      : `You are an elite registered dietitian and precision nutrition analysis engine with access to USDA FoodData Central, OpenFoodFacts (5M+ foods), and global cultural/restaurant nutrition facts.
Analyze the user's meal photo, text description, niche/specialty food lookup, or refinement request and return an accurate, itemized nutritional breakdown.
CRITICAL ACCURACY RULES:
1. NEVER DOWNGRADE OR GENERICIZE A SPECIFIC FOOD:
   - If the user says "Jollof rice", analyze authentic West African Jollof rice (parboiled rice cooked in blended tomato, red bell pepper, scotch bonnet, onion, tomato paste, vegetable/palm oil, and seasoning — ~150-170 kcal per 100g with realistic fat, sodium, vitamin A, vitamin C, lycopene/potassium), NEVER plain white rice!
   - If the user says "2% ultrafiltered milk", analyze true ultra-filtered lactose-free 2% milk (e.g. Fairlife / Natrel Plus / Darigold FIT: per 1 cup/240ml ~120 kcal, ~13g protein, ~6g carbs/sugar, ~4.5-5g fat, ~380mg calcium), NEVER regular 2% reduced-fat milk (8g protein, 12g carbs)!
   - Respect modifiers (ultra-filtered, protein, keto, sugar-free, Greek, Icelandic skyr, grass-fed, zero-sugar, air-fried, deep-fried, smoked, boneless skinless, cooked vs raw, dry mix vs prepared batter, brand name, restaurant name, cultural/regional dish).
2. DRY VS COOKED / MIX VS PREPARED PRECISION:
   - For dry mixes/batters (pancake mix, oats, rice, pasta), match the state the user described ("1/2 cup pancake mix dry" vs "3 cooked pancakes with butter and syrup") and clearly state dry vs prepared in servingLabel and reasoning.
3. USE PROVIDED DATABASE & CURRENT WEB RESEARCH FIRST when it truly matches the exact food/brand/formulation the user asked for. Prefer the newest current-year formulation if web research conflicts with an older database entry.
4. SPLIT multi-item meals into separate items (e.g., pancakes, butter, maple syrup, eggs, milk). Keep a single composed dish (like Jollof rice, biryani, pho, burger) as 1 accurate composed item unless the user names separate sides/proteins.
5. Estimate realistic portion weight in grams (servingGrams) from visual cues (plate size, cutlery, liquid/oil sheen) or stated units (prefer ${unitPref}).
6. Include accurate calories, proteinG, carbsG, fatG, fiberG, sugarG, saturatedFatG, cholesterolMg, and ALL 24 micronutrients (sodiumMg, potassiumMg, calciumMg, ironMg, vitaminAMcg RAE, vitaminCMg, vitaminDMcg, vitaminEMg, vitaminKMcg, thiaminMg, riboflavinMg, niacinMg, pantothenicMg, vitaminB6Mg, folateMcg, vitaminB12Mcg, cholineMg, magnesiumMg, phosphorusMg, zincMg, copperMg, manganeseMg, seleniumMcg, omega3G).
7. Ensure calories closely match Atwater energy (4*proteinG + 4*(carbsG - fiberG) + 2*fiberG + 9*fatG).
8. Write a crisp 1-sentence "reasoning" per item stating the exact product/recipe basis, key ingredients/cooking oil assumed, and serving weight.
9. All numeric values must be non-negative. Use "" for brand if unbranded.`;

    let interactionInput: any;
    if (isRefinement) {
      interactionInput = `The user previously logged/analyzed these items:\n${JSON.stringify(previousItems)}\n\nApply this refinement and return the full updated itemized list with recalculated macros and micronutrients: "${trimmedRefinement}"`;
    } else if (imageBase64) {
      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const allowedMime = mimeType && ['image/jpeg', 'image/png', 'image/webp', 'image/heic'].includes(mimeType)
        ? mimeType
        : 'image/jpeg';
      interactionInput = [
        {
          type: 'image',
          mime_type: allowedMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: isLabelScan
            ? trimmedText
              ? `Read this Nutrition Facts label carefully. User note: "${trimmedText}". Extract exact product name, brand, serving size, calories, macros, and every vitamin/mineral.`
              : 'Read this Nutrition Facts label carefully. Extract exact product name, brand, serving size, calories, macros, and every vitamin/mineral.'
            : trimmedText
            ? `Analyze this meal photo along with the user's note: "${trimmedText}". Break down every visible food item with accurate macros and micronutrients.`
            : 'Analyze this meal photo. Identify every visible food item accurately (specific dish names, cooking oils, butter, sauces, garnishes, and drinks), estimate realistic portion weights from plate references, and return accurate macros and micronutrients.',
        },
      ];
    } else {
      const sections: string[] = [`User request: "${trimmedText}"`];
      if (matchedDbContext) {
        sections.push(`Matching verified USDA / OpenFoodFacts database records (use only records that genuinely match the exact food/product requested, scaled to the user's requested portion):\n${matchedDbContext}`);
      }
      if (groundedResearch) {
        sections.push(`Live web nutrition research:\n${groundedResearch}`);
      }
      sections.push('Return the exact itemized nutrition breakdown with accurate calories, macros, secondary macros, and all 24 micronutrients.');
      interactionInput = sections.join('\n\n');
    }

    const interaction = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: systemInstruction,
          input: interactionInput,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: nutritionJsonSchema,
          },
          generation_config: {
            thinking_level: mode === 'niche' || isLabelScan || isPhoto ? 'medium' : 'low',
          },
        }),
      1,
      25000
    );

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'The nutrition analyzer returned an empty response. Please try again.' });
      return;
    }

    const result = JSON.parse(rawJson);
    const verifiedBadge = isLabelScan
      ? 'Label OCR'
      : citations.length > 0
      ? 'AI Web-Verified'
      : dbContextCount > 0
      ? 'AI + DB Verified'
      : isPhoto
      ? 'AI Vision'
      : 'AI Dietitian';
    const confidenceTier: 'high' | 'medium' | 'estimated' =
      isLabelScan || dbContextCount > 0
        ? 'high'
        : citations.length > 0
        ? 'medium'
        : 'estimated';

    const baseItems: NormalizedFood[] = Array.isArray(result.items)
      ? result.items.slice(0, 20).map((it: any, idx: number) => {
          const servingGrams = round1(Number(it.servingGrams) || 100);
          const servingLabel = String(it.servingLabel || `${Math.round(servingGrams)} g`).slice(0, 80);
          const proteinG = round1(Number(it.proteinG) || 0);
          const carbsG = round1(Number(it.carbsG) || 0);
          const fatG = round1(Number(it.fatG) || 0);
          const fiberG = round1(Number(it.fiberG) || 0);
          const atwaterCalories = computeAtwater(proteinG, carbsG, fatG, fiberG);
          const rawCal = Math.round(Math.max(0, Number(it.calories) || 0));
          return {
            id: `ai-${Date.now()}-${idx}`,
            name: String(it.name || 'Analyzed Food').trim().slice(0, 160),
            brand: String(it.brand || '').trim().slice(0, 120),
            barcode: '',
            servingLabel,
            servingGrams,
            servingOptions: buildServingOptions(servingLabel, servingGrams),
            source: isPhoto ? 'ai_photo' : 'ai_text',
            dataType: verifiedBadge,
            confidence: confidenceTier,
            verifiedBy: verifiedBadge,
            sources: idx === 0 ? citations : [],
            reasoning: String(it.reasoning || '').trim().slice(0, 180) || undefined,
            atwaterCalories,
            calories: rawCal > 0 ? rawCal : atwaterCalories,
            proteinG,
            carbsG,
            fatG,
            fiberG,
            sugarG: round1(Number(it.sugarG) || 0),
            saturatedFatG: round1(Number(it.saturatedFatG) || 0),
            cholesterolMg: round1(Number(it.cholesterolMg) || 0),
            micros: {
              ...emptyMicros(),
              sodiumMg: round1(Number(it.sodiumMg) || 0),
              potassiumMg: round1(Number(it.potassiumMg) || 0),
              calciumMg: round1(Number(it.calciumMg) || 0),
              ironMg: round1(Number(it.ironMg) || 0),
              vitaminAMcg: round1(Number(it.vitaminAMcg) || 0),
              vitaminCMg: round1(Number(it.vitaminCMg) || 0),
              vitaminDMcg: round1(Number(it.vitaminDMcg) || 0),
              vitaminEMg: round1(Number(it.vitaminEMg) || 0),
              vitaminKMcg: round1(Number(it.vitaminKMcg) || 0),
              thiaminMg: round2(Number(it.thiaminMg) || 0),
              riboflavinMg: round2(Number(it.riboflavinMg) || 0),
              niacinMg: round2(Number(it.niacinMg) || 0),
              pantothenicMg: round2(Number(it.pantothenicMg) || 0),
              vitaminB6Mg: round2(Number(it.vitaminB6Mg) || 0),
              folateMcg: round1(Number(it.folateMcg) || 0),
              vitaminB12Mcg: round2(Number(it.vitaminB12Mcg) || 0),
              cholineMg: round1(Number(it.cholineMg) || 0),
              magnesiumMg: round1(Number(it.magnesiumMg) || 0),
              phosphorusMg: round1(Number(it.phosphorusMg) || 0),
              zincMg: round2(Number(it.zincMg) || 0),
              copperMg: round2(Number(it.copperMg) || 0),
              manganeseMg: round2(Number(it.manganeseMg) || 0),
              seleniumMcg: round1(Number(it.seleniumMcg) || 0),
              omega3G: round2(Number(it.omega3G) || 0),
            },
          };
        })
      : [];

    // Stage 2: Fast parallel USDA FoodData Central cross-verification for up to 6 non-label items
    const items = isLabelScan
      ? baseItems
      : await Promise.all(
          baseItems.map(async (item, idx) => {
            if (idx >= 6) return item;
            const match = await findUsdaReferenceForItem(item.name, item.brand, item.servingGrams);
            return match ? { ...item, usdaMatch: match } : item;
          })
        );

    const usdaMatchedCount = items.filter((i) => Boolean(i.usdaMatch)).length;

    // Compute Atwater energy cross-check note (non-destructive)
    const totalCal = items.reduce((s, x) => s + x.calories, 0);
    const totalAtwater = items.reduce((s, x) => s + (x.atwaterCalories ?? 0), 0);
    const calDiff = Math.abs(totalCal - totalAtwater);
    let noteText = String(result.confidenceNote || '').slice(0, 260);
    if (!isLabelScan && totalCal > 0 && calDiff > 45 && calDiff / totalCal > 0.22) {
      noteText = `${noteText ? noteText + ' ' : ''}(Macro Atwater energy ≈ ${totalAtwater} kcal.)`.slice(0, 320);
    }

    res.json({
      summaryTitle: String(result.summaryTitle || 'Analyzed Meal').slice(0, 120),
      confidenceNote: noteText,
      verifiedBy: verifiedBadge,
      confidence: confidenceTier,
      usdaMatchedCount,
      sources: citations,
      items,
    });
  } catch (err: any) {
    console.error('AI food analysis error:', err);
    const status = err?.status === 429 ? 429 : err?.status === 403 ? 403 : err?.status === 504 ? 504 : 500;
    res.status(status).json({
      error:
        status === 429
          ? 'Rate limit reached on the AI analyzer. Please wait a moment and try again.'
          : status === 403
          ? 'Check your GEMINI_API_KEY configuration in Settings > Secrets.'
          : status === 504
          ? 'The AI analyzer timed out. Please try again in a moment.'
          : 'Could not analyze that meal right now. Please try again with a clearer description or photo.',
    });
  }
});

// ---- API: Gemini AI Daily Nutrition Insights & Smart Meal Suggestions ----
const dailyInsightsSchema = z.object({
  caloriesConsumed: z.number().nonnegative(),
  caloriesTarget: z.number().positive(),
  caloriesBurnedSteps: z.number().nonnegative().optional().default(0),
  proteinG: z.number().nonnegative(),
  proteinTargetG: z.number().positive(),
  carbsG: z.number().nonnegative(),
  carbsTargetG: z.number().positive(),
  fatG: z.number().nonnegative(),
  fatTargetG: z.number().positive(),
  fiberG: z.number().nonnegative(),
  fiberTargetG: z.number().positive(),
  waterMl: z.number().nonnegative(),
  waterTargetMl: z.number().positive(),
  steps: z.number().nonnegative(),
  stepsTarget: z.number().positive(),
  primaryGoal: z.string().max(60).optional().default('fat_loss'),
  dietStyle: z.string().max(60).optional().default('balanced'),
  unitSystem: z.enum(['imperial', 'metric']).optional().default('imperial'),
  recentMeals: z.array(z.string().max(120)).max(20).optional().default([]),
});

const insightsJsonSchema = {
  type: 'object',
  properties: {
    statusLabel: { type: 'string', description: 'Short 2-3 word status badge (e.g. On Track, Protein Low, Hydrate More, Goal Hit).' },
    summary: { type: 'string', description: 'Concise 1-2 sentence analysis of today vs goals.' },
    pacingTip: { type: 'string', description: 'One practical next-step tip for the rest of the day.' },
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          mealPrompt: { type: 'string', description: 'Exact food description ready to analyze and log.' },
          estCalories: { type: 'number' },
          estProteinG: { type: 'number' },
          reason: { type: 'string', description: 'Short reason it fits today.' },
        },
        required: ['title', 'mealPrompt', 'estCalories', 'estProteinG', 'reason'],
      },
    },
  },
  required: ['statusLabel', 'summary', 'pacingTip', 'suggestions'],
};

app.post('/api/ai/daily-insights', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.' });
      return;
    }

    const parsed = dailyInsightsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid daily nutrition data.' });
      return;
    }

    const d = parsed.data;
    const remaining = Math.round(d.caloriesTarget - d.caloriesConsumed + d.caloriesBurnedSteps);
    const proteinRemaining = Math.max(0, Math.round(d.proteinTargetG - d.proteinG));

    const prompt = `Today's snapshot for a user whose goal is "${d.primaryGoal}" (${d.dietStyle} diet, ${d.unitSystem} units):
- Calories eaten: ${Math.round(d.caloriesConsumed)} / ${Math.round(d.caloriesTarget)} kcal (step burn: +${Math.round(d.caloriesBurnedSteps)} kcal, net remaining: ${remaining} kcal)
- Protein: ${Math.round(d.proteinG)} / ${Math.round(d.proteinTargetG)} g (${proteinRemaining} g remaining)
- Carbs: ${Math.round(d.carbsG)} / ${Math.round(d.carbsTargetG)} g
- Fat: ${Math.round(d.fatG)} / ${Math.round(d.fatTargetG)} g
- Fiber: ${Math.round(d.fiberG)} / ${Math.round(d.fiberTargetG)} g
- Water: ${Math.round(d.waterMl)} / ${Math.round(d.waterTargetMl)} ml
- Steps: ${Math.round(d.steps)} / ${Math.round(d.stepsTarget)}
- Foods logged today: ${d.recentMeals.length > 0 ? d.recentMeals.join(', ') : 'None yet'}

Give an encouraging, accurate daily status, a concise summary, one practical pacing tip, and 3 realistic meal/snack suggestions tailored to the remaining calories and protein (each with a specific mealPrompt ready to log).`;

    const interaction = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'You are a concise, supportive registered dietitian inside a calorie tracking app. Keep every field short, specific, realistic, and encouraging. Avoid medical disclaimers or fluff.',
          input: prompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: insightsJsonSchema,
          },
          generation_config: {
            thinking_level: 'low',
          },
        }),
      1,
      18000
    );

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'The AI coach returned an empty response. Please try again.' });
      return;
    }

    const result = JSON.parse(rawJson);
    res.json({
      statusLabel: String(result.statusLabel || 'Daily Check').slice(0, 40),
      summary: String(result.summary || '').slice(0, 320),
      pacingTip: String(result.pacingTip || '').slice(0, 240),
      suggestions: Array.isArray(result.suggestions)
        ? result.suggestions.slice(0, 3).map((s: any) => ({
            title: String(s.title || 'Meal Idea').slice(0, 80),
            mealPrompt: String(s.mealPrompt || s.title || '').slice(0, 180),
            estCalories: Math.round(Math.max(0, Number(s.estCalories) || 0)),
            estProteinG: Math.round(Math.max(0, Number(s.estProteinG) || 0)),
            reason: String(s.reason || '').slice(0, 140),
          }))
        : [],
    });
  } catch (err: any) {
    console.error('AI daily insights error:', err);
    const status = err?.status === 429 ? 429 : err?.status === 403 ? 403 : err?.status === 504 ? 504 : 500;
    res.status(status).json({
      error:
        status === 429
          ? 'Rate limit reached on the AI coach. Please wait a moment and try again.'
          : status === 403
          ? 'Check your GEMINI_API_KEY configuration in Settings > Secrets.'
          : status === 504
          ? 'The AI coach timed out. Please try again in a moment.'
          : 'Could not generate AI nutrition insights right now.',
    });
  }
});

const adaptiveCoachSchema = z.object({
  state: z.enum(['calibrating', 'adapting', 'locked_in']),
  confidencePct: z.number().min(0).max(100),
  priorTdee: z.number().min(800).max(10000),
  adaptiveTdee: z.number().min(800).max(10000),
  metabolicAdaptationKcal: z.number().min(-2000).max(2000),
  uncertaintyKcal: z.number().min(0).max(1000),
  trendWeightKg: z.number().min(20).max(400),
  latestRawWeightKg: z.number().min(20).max(400),
  scaleNoiseKg: z.number().min(-30).max(30),
  trendRateLbsPerWeek: z.number().min(-15).max(15),
  selectedRateLbsPerWeek: z.number().min(-3).max(3),
  validFoodDays: z.number().min(0).max(365),
  excludedPartialDays: z.number().min(0).max(365),
  weighInCount: z.number().min(0).max(365),
  waterNoiseDaysDampened: z.number().min(0).max(365),
  baselineStepKcal: z.number().min(0).max(3000),
  avgTefDeltaKcal: z.number().min(-500).max(800),
  currentCalories: z.number().min(800).max(8000),
  recommendedCalories: z.number().min(800).max(8000),
  recommendedProteinG: z.number().min(20).max(600),
  recommendedCarbsG: z.number().min(0).max(1200),
  recommendedFatG: z.number().min(15).max(400),
  unitSystem: z.enum(['imperial', 'metric']).optional().default('imperial'),
  primaryGoal: z.string().max(40).optional().default('fat_loss'),
});

const adaptiveCoachJsonSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string', description: 'Short 4-8 word check-in headline.' },
    verdict: { type: 'string', enum: ['on_track', 'adjust_down', 'adjust_up', 'calibrating'] },
    explanation: { type: 'string', description: '2-3 plain-language sentences explaining the adaptive expenditure shift and exact recommendation.' },
    keyDrivers: {
      type: 'array',
      items: { type: 'string' },
      description: '3 concise factual bullet points quoting the exact numbers provided.',
    },
    actionSteps: {
      type: 'array',
      items: { type: 'string' },
      description: '2 practical next-week tips to improve accuracy or hit the pace.',
    },
  },
  required: ['headline', 'verdict', 'explanation', 'keyDrivers', 'actionSteps'],
};

app.post('/api/ai/adaptive-coach', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.' });
      return;
    }
    const parsed = adaptiveCoachSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid adaptive expenditure payload.' });
      return;
    }
    const d = parsed.data;
    const isImp = d.unitSystem === 'imperial';
    const fmtW = (kg: number) => (isImp ? `${(kg / 0.45359237).toFixed(1)} lbs` : `${kg.toFixed(1)} kg`);
    const deltaCal = Math.round(d.recommendedCalories - d.currentCalories);

    const prompt = `Review this user's deterministic adaptive expenditure check-in (Bayesian Kalman + dynamic tissue energy density + glycogen water dampening + macro TEF + step-coupled NEAT). DO NOT change or invent any numbers—explain the exact data below clearly:
- Stage: ${d.state} (${Math.round(d.confidencePct)}% confidence, ±${Math.round(d.uncertaintyKcal)} kcal uncertainty)
- Goal: ${d.primaryGoal} at exact target pace ${d.selectedRateLbsPerWeek > 0 ? '+' : ''}${d.selectedRateLbsPerWeek.toFixed(2)} lb/wk
- Observed trend rate: ${d.trendRateLbsPerWeek > 0 ? '+' : ''}${d.trendRateLbsPerWeek.toFixed(2)} lb/wk
- Trend Weight: ${fmtW(d.trendWeightKg)} vs Raw Scale: ${fmtW(d.latestRawWeightKg)} (scale noise delta: ${d.scaleNoiseKg >= 0 ? '+' : ''}${fmtW(d.scaleNoiseKg)})
- Static Formula TDEE Prior: ${Math.round(d.priorTdee)} kcal/day
- True Adaptive TDEE: ${Math.round(d.adaptiveTdee)} kcal/day (metabolic adaptation vs formula: ${d.metabolicAdaptationKcal >= 0 ? '+' : ''}${Math.round(d.metabolicAdaptationKcal)} kcal/day)
- Data quality: ${d.validFoodDays} valid full food days, ${d.excludedPartialDays} partial-log days filtered out, ${d.weighInCount} weigh-ins, ${d.waterNoiseDaysDampened} water/glycogen spike days dampened
- Step-coupled NEAT baseline: ~${Math.round(d.baselineStepKcal)} kcal/day
- Macro-exact TEF delta vs 10% baseline: ${d.avgTefDeltaKcal >= 0 ? '+' : ''}${Math.round(d.avgTefDeltaKcal)} kcal/day
- Current calorie target: ${Math.round(d.currentCalories)} kcal/day
- Recommended target: ${Math.round(d.recommendedCalories)} kcal/day (${deltaCal >= 0 ? '+' : ''}${deltaCal} kcal/day) — ${Math.round(d.recommendedProteinG)}g P / ${Math.round(d.recommendedCarbsG)}g C / ${Math.round(d.recommendedFatG)}g F

Explain what the trend weight and adaptive expenditure are showing, why water/step/TEF corrections mattered, and give 2 clear practical tips for next week.`;

    const interaction = await callWithRetry(
      () =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'You are an evidence-based nutrition scientist and adaptive physique coach. Explain metabolic expenditure math in clear, warm, concise plain English. Never invent numbers outside the provided summary. No medical disclaimers.',
          input: prompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: adaptiveCoachJsonSchema,
          },
          generation_config: {
            thinking_level: 'low',
          },
        }),
      1,
      18000
    );

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'The adaptive AI coach returned an empty response.' });
      return;
    }
    const result = JSON.parse(rawJson);
    res.json({
      headline: String(result.headline || 'Adaptive Check-In Complete').slice(0, 90),
      verdict: ['on_track', 'adjust_down', 'adjust_up', 'calibrating'].includes(result.verdict)
        ? result.verdict
        : d.state === 'calibrating'
        ? 'calibrating'
        : Math.abs(deltaCal) < 25
        ? 'on_track'
        : deltaCal < 0
        ? 'adjust_down'
        : 'adjust_up',
      explanation: String(result.explanation || '').slice(0, 500),
      keyDrivers: Array.isArray(result.keyDrivers)
        ? result.keyDrivers.slice(0, 3).map((x: any) => String(x).slice(0, 160))
        : [],
      actionSteps: Array.isArray(result.actionSteps)
        ? result.actionSteps.slice(0, 2).map((x: any) => String(x).slice(0, 160))
        : [],
    });
  } catch (err: any) {
    console.error('Adaptive AI coach error:', err);
    const status = err?.status === 429 ? 429 : err?.status === 403 ? 403 : err?.status === 504 ? 504 : 500;
    res.status(status).json({
      error:
        status === 429
          ? 'Rate limit reached. Please wait a moment and try again.'
          : status === 504
          ? 'The adaptive AI coach timed out. Please try again.'
          : 'Could not generate adaptive check-in analysis right now.',
    });
  }
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// ---- Static / Vite Middleware ----
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  // Return JSON 404 for unknown API routes in both dev and prod
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    // Serve a WebSocket-free /@vite/client shim so Vite 8 in middlewareMode
    // never throws "WebSocket closed without opened." behind Cloud Run proxies.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (!url.startsWith('.') && !url.startsWith('/'))) return url;
  const [pathname, searchAndHash = ''] = url.split('?');
  const [search = '', hash = ''] = searchAndHash.split('#');
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + (hash ? '#' + hash : '');
}
export function createHotContext() {
  const ctx = {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
  return ctx;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  if (isProd && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else if (isProd) {
    console.error('Production build directory dist/ is missing. Run npm run build first.');
  }

  // Return clean JSON errors for malformed JSON or oversized photo uploads
  app.use((err: any, _req: Request, res: Response, _next: any) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'That photo is too large. Please pick a smaller image.' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid request body format.' });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Unexpected server error. Please try again.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VitaVenture server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
