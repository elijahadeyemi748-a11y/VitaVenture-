import {
  DailyLog,
  UserBiometrics,
  UserTargets,
  WeightEntry,
} from '../types/app';
import {
  calculateTargets,
  estimateStepCalories,
  estimateTdee,
  getMacroPercentagesFromTargets,
  getSignedWeeklyRateLbs,
  KG_PER_LB,
  MacroPercentages,
  shiftDateIso,
  todayIso,
} from './nutrition';

export type AdaptiveState = 'calibrating' | 'adapting' | 'locked_in';

export interface AdaptiveTimelinePoint {
  date: string;
  label: string;
  rawWeightKg: number | null;
  trendWeightKg: number;
  caloriesIn: number | null;
  steps: number;
  waterDampened: boolean;
  excludedPartialLog: boolean;
  adaptiveTdee: number;
}

export interface AdaptiveExpenditureResult {
  /** Current algorithm calibration stage */
  state: AdaptiveState;
  /** 0–100 confidence score based on valid food logs, weigh-in density, and Kalman variance */
  confidencePct: number;
  /** Static formula prior (Mifflin-St Jeor × activity) */
  priorTdee: number;
  /** Adaptive expenditure posterior (kcal/day) */
  adaptiveTdee: number;
  /** Difference between adaptive expenditure and formula prior */
  metabolicAdaptationKcal: number;
  /** Posterior uncertainty standard deviation (kcal/day) */
  uncertaintyKcal: number;
  /** Latest glycogen- & outlier-dampened trend weight (kg) */
  trendWeightKg: number;
  /** Latest recorded raw scale weight (kg) */
  latestRawWeightKg: number;
  /** Raw minus trend weight (positive = likely temporary water weight above trend) */
  scaleNoiseKg: number;
  /** Estimated true tissue rate of change from trend weight (lb/week) */
  trendRateLbsPerWeek: number;
  /** Number of valid full food-logging days included */
  validFoodDays: number;
  /** Number of incomplete / outlier days filtered out */
  excludedPartialDays: number;
  /** Number of raw weigh-ins recorded in the window */
  weighInCount: number;
  /** Days where sudden carb/glycogen swings or scale spikes were dampened */
  waterNoiseDaysDampened: number;
  /** Average daily step burn coupled into expenditure */
  baselineStepKcal: number;
  /** Average daily Thermic Effect of Food bonus/delta vs standard 10% baseline */
  avgTefDeltaKcal: number;
  /** Average daily valid calorie intake */
  avgValidCaloriesIn: number;
  /** Effective tissue energy density used (kcal per kg of weight change) */
  effectiveEnergyDensityKcalPerKg: number;
  /** Exact target calorie rate based on user's 0.25 lb/wk goal pace */
  selectedRateLbsPerWeek: number;
  /** Recommended daily targets derived from Adaptive TDEE + exact 0.25 lb/wk pace */
  recommendedTargets: UserTargets;
  /** Difference between recommended calories and current target calories */
  recommendedCalorieDelta: number;
  /** Whether the engine recommends applying a meaningful weekly check-in update */
  hasMeaningfulAdjustment: boolean;
  /** Plain-language summary of why the engine chose this number */
  summaryReason: string;
  /** Daily timeline for charting Raw vs Trend weight & expenditure drift */
  series: AdaptiveTimelinePoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function daysBetween(aIso: string, bIso: string): number {
  const [y1, m1, d1] = aIso.split('-').map(Number);
  const [y2, m2, d2] = bIso.split('-').map(Number);
  const t1 = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const t2 = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.round((t2 - t1) / 86400000);
}

/**
 * Dynamic tissue energy density model (inspired by Kevin Hall's NIDDK equations
 * and MacroFactor Expenditure V3). High protein intake preserves lean mass,
 * increasing energy density per kg of weight lost toward adipose tissue (~7,700 kcal/kg).
 * Lower protein intake or early-phase shifts lower effective kcal/kg because lean mass
 * & bound glycogen water account for a higher share of scale change.
 */
function estimateDynamicEnergyDensity(
  weightKg: number,
  proteinGPerKg: number,
  isEarlyPhase: boolean,
  isLosing: boolean
): number {
  const baseFatKgDensity = 7700; // ~3,500 kcal/lb reference
  // Higher body weight tends to partition slightly more loss from fat mass
  const massFactor = clamp((weightKg - 55) / 65, -0.4, 1.0);
  // Adequate protein (>= 1.6 g/kg) shifts weight loss toward fat mass (~7,600–7,850 kcal/kg)
  const proteinFactor = clamp((proteinGPerKg - 1.2) / 1.0, -0.6, 0.8);

  let density = baseFatKgDensity - (isLosing ? 450 : 250) + massFactor * 380 + proteinFactor * 320;
  // Early deficit/surplus shifts involve disproportionate water + glycogen movement
  if (isEarlyPhase) {
    density *= 0.86;
  }
  return Math.round(clamp(density, 5900, 8100));
}

/**
 * Exact Thermic Effect of Food (TEF) delta vs standard 10% assumption.
 * Protein ~25%, Carbs ~7%, Fat ~2%. Positive bonus when eating higher protein.
 */
function computeTefDeltaKcal(proteinG: number, carbsG: number, fatG: number, caloriesIn: number): number {
  if (caloriesIn <= 0) return 0;
  const pKcal = Math.max(0, proteinG) * 4;
  const cKcal = Math.max(0, carbsG) * 4;
  const fKcal = Math.max(0, fatG) * 9;
  const macroSum = pKcal + cKcal + fKcal;
  if (macroSum < 150) return 0;
  const actualTef = pKcal * 0.25 + cKcal * 0.07 + fKcal * 0.02;
  const assumedTef = macroSum * 0.1;
  return clamp(actualTef - assumedTef, -120, 260);
}

/**
 * Computes targets from an explicit expenditure (kcal/day) while keeping exact
 * 0.25 lb/wk pace increments, preserving user macro split, and protecting
 * hormonal fat & lean-mass protein floors.
 */
export function calculateTargetsFromExpenditure(
  bio: UserBiometrics,
  expenditureKcal: number,
  rateLbsOverride?: number,
  customMacros?: MacroPercentages
): UserTargets {
  const base = calculateTargets(bio, customMacros);
  const signedRate =
    typeof rateLbsOverride === 'number'
      ? Math.min(2, Math.max(-2, Math.round(rateLbsOverride * 4) / 4))
      : getSignedWeeklyRateLbs(bio);

  // Exact daily kcal delta from signed 0.25 lb/wk rate (1 lb = 3500 kcal => 500 kcal/day per lb/wk)
  const dailyDelta = Math.round(signedRate * 500);
  const floor = bio.sex === 'female' ? 1200 : 1400;
  const calories = clamp(Math.round(expenditureKcal + dailyDelta), floor, 6000);

  const split = customMacros ?? getMacroPercentagesFromTargets(base);
  const totalPct = Math.max(1, split.proteinPct + split.carbsPct + split.fatPct);
  let proteinG = Math.round((calories * (split.proteinPct / totalPct)) / 4);
  let fatG = Math.round((calories * (split.fatPct / totalPct)) / 9);

  // Evidence-based coaching guardrails:
  // Only enforce gentle fat floor (0.45g/kg) & lean-mass protein floor when in a deficit
  if (signedRate < -0.05 && bio.weightKg > 0 && !customMacros) {
    const minFatG = Math.max(35, Math.round(bio.weightKg * 0.45));
    const minProteinG = Math.round(bio.weightKg * 1.5);
    proteinG = Math.max(proteinG, Math.min(minProteinG, Math.round((calories * 0.42) / 4)));
    fatG = Math.max(fatG, Math.min(minFatG, Math.round((calories * 0.35) / 9)));
  }

  proteinG = clamp(proteinG, 20, 600);
  fatG = clamp(fatG, 15, 400);
  const carbsKcal = Math.max(0, calories - proteinG * 4 - fatG * 9);
  const carbsG = clamp(Math.round(carbsKcal / 4), 0, 1200);
  const fiberG = clamp(Math.round((calories / 1000) * 14), 20, 150);

  return {
    ...base,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
  };
}

/**
 * VitaVenture Adaptive Expenditure Engine (MacroFactor V3-inspired + Enhanced):
 * 1. Bayesian Kalman state-space expenditure tracking (no naive 3,500 kcal/lb lag)
 * 2. Glycogen/carb-swing + Huber outlier-dampened Trend Weight filter
 * 3. Partial-logging / fasting day exclusion via rolling median & MAD
 * 4. Macro-exact Thermic Effect of Food (TEF) adjustment
 * 5. Step-coupled NEAT separation so single active/lazy days don't distort baseline metabolism
 */
export function computeAdaptiveExpenditure(
  bio: UserBiometrics,
  currentTargets: UserTargets,
  recentLogs: DailyLog[],
  weightEntries: WeightEntry[],
  windowDays = 35
): AdaptiveExpenditureResult {
  const priorTdee = estimateTdee(bio);
  const today = todayIso();
  const selectedRateLbs = getSignedWeeklyRateLbs(bio);
  const userMacros = getMacroPercentagesFromTargets(currentTargets);

  // Index daily logs by date (newest write wins if duplicated)
  const logByDate = new Map<string, DailyLog>();
  for (const lg of recentLogs || []) {
    if (lg?.date && /^\d{4}-\d{2}-\d{2}$/.test(lg.date)) {
      logByDate.set(lg.date, lg);
    }
  }

  // Average multiple same-day weigh-ins cleanly
  const weightsByDateRaw = new Map<string, number[]>();
  for (const we of weightEntries || []) {
    if (we?.date && /^\d{4}-\d{2}-\d{2}$/.test(we.date) && Number.isFinite(we.weightKg) && we.weightKg >= 20 && we.weightKg <= 400) {
      const arr = weightsByDateRaw.get(we.date) || [];
      arr.push(we.weightKg);
      weightsByDateRaw.set(we.date, arr);
    }
  }
  const weightByDate = new Map<string, number>();
  weightsByDateRaw.forEach((vals, d) => {
    weightByDate.set(d, vals.reduce((s, v) => s + v, 0) / vals.length);
  });

  // Determine analysis start date
  const allWeightDates = Array.from(weightByDate.keys()).sort();
  const allLogDates = Array.from(logByDate.keys()).sort();
  const maxStartIso = shiftDateIso(today, -(windowDays - 1));
  const earliestDataIso = [allWeightDates[0], allLogDates[0]].filter(Boolean).sort()[0] || today;
  const startIso = earliestDataIso > maxStartIso ? earliestDataIso : maxStartIso;

  const spanDays = clamp(daysBetween(startIso, today) + 1, 1, windowDays);
  const dates: string[] = [];
  for (let i = 0; i < spanDays; i++) {
    dates.push(shiftDateIso(startIso, i));
  }

  // Baseline calorie intake for partial-log detection (median + MAD)
  const positiveIntakes = Array.from(logByDate.values())
    .map((l) => Number(l.caloriesIn) || 0)
    .filter((c) => c >= 300);
  const medianIntake = positiveIntakes.length >= 3 ? median(positiveIntakes) : priorTdee * 0.9;
  const intakeDeviations = positiveIntakes.map((c) => Math.abs(c - medianIntake));
  const madIntake = intakeDeviations.length >= 3 ? median(intakeDeviations) : medianIntake * 0.2;
  const partialFloor = Math.max(450, Math.min(medianIntake * 0.42, medianIntake - Math.max(650, madIntake * 2.8)));

  // Baseline step burn so single hikes don't skew resting metabolic drift
  const stepBurns = dates.map((d) => {
    const lg = logByDate.get(d);
    if (!lg) return 0;
    const rawBurn = Number(lg.caloriesBurnedSteps) || 0;
    if (rawBurn > 0) return rawBurn;
    return estimateStepCalories(Number(lg.steps) || 0, bio.weightKg);
  });
  const activeStepDays = stepBurns.filter((b) => b > 40);
  const baselineStepKcal =
    activeStepDays.length >= 3
      ? Math.round(median(activeStepDays))
      : Math.round(estimateStepCalories(currentTargets.steps || 8500, bio.weightKg) * 0.8);

  // Rolling carb baseline for glycogen-bound water dampening
  const carbValues = Array.from(logByDate.values())
    .map((l) => Number(l.carbsG) || 0)
    .filter((c) => c > 10);
  const baselineCarbsG = carbValues.length >= 3 ? median(carbValues) : currentTargets.carbsG || 200;

  // Initial raw & trend weight seed
  const firstKnownWeight =
    allWeightDates.length > 0 ? weightByDate.get(allWeightDates[0])! : bio.weightKg;
  const latestRawWeightKg =
    allWeightDates.length > 0
      ? weightByDate.get(allWeightDates[allWeightDates.length - 1])!
      : bio.weightKg;

  // Bayesian Kalman state for Expenditure (TDEE)
  let tdeeState = priorTdee;
  let tdeeVariance = 320 * 320; // σ_prior ≈ 320 kcal/day uncertainty
  const processNoisePerDay = 18 * 18; // allowed metabolic drift variance per day

  // 2-state α-β Kalman filter for lag-free Trend Weight + Velocity
  let trendWeightKg = firstKnownWeight;
  let trendVelocityKgPerDay = 0;
  let lastWeighIdx = 0;
  let validFoodDays = 0;
  let excludedPartialDays = 0;
  let waterNoiseDaysDampened = 0;
  let sumValidIntake = 0;
  let sumTefDelta = 0;
  let sumProteinPerKg = 0;
  let tefCount = 0;
  let effectiveDensityLast = 7400;

  // Track smoothed rolling 14-day intake/weight buffers for expenditure updates
  const recentValidIntakes: Array<{ idx: number; cal: number; stepDelta: number; tefDelta: number }> = [];
  const trendHistory: number[] = [];
  const series: AdaptiveTimelinePoint[] = [];

  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    const lg = logByDate.get(date);
    const rawW = weightByDate.has(date) ? weightByDate.get(date)! : null;
    const prevLog = i > 0 ? logByDate.get(dates[i - 1]) : undefined;
    const prevCarbsG = prevLog ? Number(prevLog.carbsG) || 0 : baselineCarbsG;

    // 1. Check food-log completeness & compute TEF
    const rawCal = lg ? Number(lg.caloriesIn) || 0 : 0;
    const isExcludedPartial = Boolean(lg && rawCal > 0 && rawCal < partialFloor);
    const isValidFood = Boolean(lg && rawCal >= partialFloor);
    const stepBurn = stepBurns[i] || 0;
    const stepDelta = lg && activeStepDays.length >= 3 ? clamp(stepBurn - baselineStepKcal, -450, 550) : 0;

    let tefDelta = 0;
    if (isValidFood && lg) {
      validFoodDays++;
      sumValidIntake += rawCal;
      const pG = Number(lg.proteinG) || 0;
      const cG = Number(lg.carbsG) || 0;
      const fG = Number(lg.fatG) || 0;
      tefDelta = computeTefDeltaKcal(pG, cG, fG, rawCal);
      sumTefDelta += tefDelta;
      sumProteinPerKg += pG / Math.max(35, trendWeightKg);
      tefCount++;
      recentValidIntakes.push({ idx: i, cal: rawCal, stepDelta, tefDelta });
    } else if (isExcludedPartial) {
      excludedPartialDays++;
    }

    // 2. Predict step of 2-state α-β Kalman Trend Weight filter (eliminates EMA steady-state lag!)
    if (i > 0) {
      trendWeightKg += trendVelocityKgPerDay;
      // Gentle damping on velocity prevents runaway extrapolation across long weigh-in gaps
      trendVelocityKgPerDay *= 0.96;
    }

    // Measurement update with glycogen/carb-swing & Huber outlier dampening
    let waterDampened = false;
    if (rawW !== null) {
      const residualKg = rawW - trendWeightKg;
      // Glycogen water swing check: +100g carbs over baseline binds ~300–400g water overnight
      const carbSwingG = prevLog ? prevCarbsG - baselineCarbsG : 0;
      const expectedWaterKg = Math.abs(carbSwingG) > 55 ? (carbSwingG / 100) * 0.34 : 0;
      const explainsSpike =
        expectedWaterKg !== 0 && Math.sign(expectedWaterKg) === Math.sign(residualKg) && Math.abs(residualKg) > 0.25;

      const dt = i === 0 ? 1 : Math.max(1, i - lastWeighIdx);
      let alpha = i === 0 ? 1.0 : Math.min(0.45, 0.22 + (dt - 1) * 0.045);
      let beta = i === 0 ? 0 : Math.min(0.08, 0.032 + (dt - 1) * 0.008);

      if (i > 0 && explainsSpike) {
        alpha *= 0.35; // Strongly dampen glycogen-driven scale swings
        beta *= 0.15;
        waterDampened = true;
        waterNoiseDaysDampened++;
      } else if (i > 0 && Math.abs(residualKg) > 1.1) {
        // Huber-style robust down-weighting for unexplained sudden water/sodium jumps
        const scale = clamp(1.1 / Math.abs(residualKg), 0.25, 0.72);
        alpha *= scale;
        beta *= scale * 0.4;
        waterDampened = true;
        waterNoiseDaysDampened++;
      }

      if (i === 0) {
        trendWeightKg = rawW;
        trendVelocityKgPerDay = 0;
      } else {
        const adjustedRaw = explainsSpike ? rawW - clamp(expectedWaterKg * 0.65, -1.0, 1.0) : rawW;
        const innov = adjustedRaw - trendWeightKg;
        trendWeightKg += alpha * innov;
        trendVelocityKgPerDay = clamp(trendVelocityKgPerDay + (beta * innov) / dt, -0.25, 0.25);
      }
      lastWeighIdx = i;
    }

    trendHistory.push(trendWeightKg);

    // 3. Bayesian Kalman Expenditure Update (only once we have enough window + weigh-ins)
    tdeeVariance += processNoisePerDay;
    const lookback = 14;
    if (i >= 5 && allWeightDates.length >= 2) {
      const windowStartIdx = Math.max(0, i - lookback + 1);
      const windowLogs = recentValidIntakes.filter((e) => e.idx >= windowStartIdx && e.idx <= i);
      const wStartDate = dates[windowStartIdx];
      const hasSpanWeight =
        allWeightDates.some((d) => d <= dates[i]) &&
        allWeightDates.some((d) => d <= wStartDate || daysBetween(dates[windowStartIdx], d) <= 4);

      if (windowLogs.length >= 4 && hasSpanWeight) {
        const avgCal = windowLogs.reduce((s, e) => s + e.cal, 0) / windowLogs.length;
        const avgStepDelta = windowLogs.reduce((s, e) => s + e.stepDelta, 0) / windowLogs.length;

        const dDays = Math.max(1, i - windowStartIdx);
        const deltaWeightKg = trendHistory[i] - trendHistory[windowStartIdx];
        const avgProteinPerKg = tefCount > 0 ? sumProteinPerKg / tefCount : 1.4;
        const isEarlyPhase = validFoodDays < 10;
        const density = estimateDynamicEnergyDensity(trendWeightKg, avgProteinPerKg, isEarlyPhase, deltaWeightKg < 0);
        effectiveDensityLast = density;

        // Dynamic energy balance equation (TEF is naturally embedded in observed weight change;
        // we subtract transient step deviations so single hikes don't skew baseline metabolism)
        const rawObsTdee = avgCal - (density * deltaWeightKg) / dDays - avgStepDelta;
        const clampedObsTdee = clamp(rawObsTdee, priorTdee - 950, priorTdee + 950);

        // Observation noise drops as we accumulate more valid logged food days in the window
        const coverage = windowLogs.length / Math.max(1, dDays);
        const obsStdDev = clamp(420 - coverage * 180 - (allWeightDates.length >= 6 ? 70 : 0), 160, 480);
        const R = obsStdDev * obsStdDev;

        // Kalman gain K
        const K = tdeeVariance / (tdeeVariance + R);
        const rawStep = K * (clampedObsTdee - tdeeState);
        // Smooth rate-limiter (±65 kcal/day max drift for fast yet stable convergence)
        const limitedStep = clamp(rawStep, -65, 65);
        tdeeState = clamp(tdeeState + limitedStep, Math.max(1150, priorTdee - 850), priorTdee + 850);
        tdeeVariance = Math.max(85 * 85, (1 - K) * tdeeVariance);
      }
    }

    series.push({
      date,
      label: date.slice(5),
      rawWeightKg: rawW !== null ? Math.round(rawW * 100) / 100 : null,
      trendWeightKg: Math.round(trendWeightKg * 100) / 100,
      caloriesIn: lg && rawCal > 0 ? Math.round(rawCal) : null,
      steps: lg ? Math.round(Number(lg.steps) || 0) : 0,
      waterDampened,
      excludedPartialLog: isExcludedPartial,
      adaptiveTdee: Math.round(tdeeState),
    });
  }

  // Compute trend slope over last 14 days (or available span)
  const slopeSpan = Math.min(14, trendHistory.length - 1);
  const trendSlopeKgPerDay =
    slopeSpan >= 1
      ? (trendHistory[trendHistory.length - 1] - trendHistory[trendHistory.length - 1 - slopeSpan]) / slopeSpan
      : 0;
  const trendRateLbsPerWeek = Math.round(((trendSlopeKgPerDay * 7) / KG_PER_LB) * 100) / 100;

  // Confidence score (0–100) driven by food-log coverage, weigh-in count, and posterior uncertainty
  const foodScore = clamp(validFoodDays / 14, 0, 1) * 45;
  const weighScore = clamp(allWeightDates.length / 8, 0, 1) * 35;
  const uncertaintyKcal = Math.round(Math.sqrt(tdeeVariance));
  const varianceScore = clamp((320 - uncertaintyKcal) / 210, 0, 1) * 20;
  const confidencePct = Math.round(clamp(foodScore + weighScore + varianceScore, 0, 100));

  let state: AdaptiveState = 'calibrating';
  if (validFoodDays >= 14 && allWeightDates.length >= 4 && confidencePct >= 62) {
    state = 'locked_in';
  } else if (validFoodDays >= 4 && allWeightDates.length >= 2) {
    state = 'adapting';
  }

  // Bayesian blend toward prior when still calibrating so sparse data never whipsaws targets
  const blendWeight = state === 'locked_in' ? 1.0 : state === 'adapting' ? clamp(confidencePct / 75, 0.35, 0.9) : clamp(confidencePct / 120, 0, 0.25);
  const adaptiveTdee = Math.round(priorTdee * (1 - blendWeight) + tdeeState * blendWeight);
  const metabolicAdaptationKcal = adaptiveTdee - priorTdee;
  const avgValidCaloriesIn = validFoodDays > 0 ? Math.round(sumValidIntake / validFoodDays) : 0;
  const avgTefDeltaKcal = tefCount > 0 ? Math.round(sumTefDelta / tefCount) : 0;

  // Recommended targets using exact Adaptive TDEE + exact 0.25 lb/wk goal pace
  const recommendedTargets = calculateTargetsFromExpenditure(
    bio,
    adaptiveTdee,
    selectedRateLbs,
    userMacros
  );
  const recommendedCalorieDelta = recommendedTargets.calories - currentTargets.calories;
  const hasMeaningfulAdjustment = state !== 'calibrating' && Math.abs(recommendedCalorieDelta) >= 25;

  let summaryReason = '';
  if (state === 'calibrating') {
    const needLogs = Math.max(0, 4 - validFoodDays);
    const needWeighIns = Math.max(0, 2 - allWeightDates.length);
    summaryReason =
      needLogs > 0 || needWeighIns > 0
        ? `Gathering baseline (${validFoodDays}/4 full food days, ${allWeightDates.length}/2 weigh-ins). Using formula prior with glycogen & step tracking ready.`
        : 'Calibrating your metabolism against early trend weight shifts. Targets stay steady until confidence climbs.';
  } else if (Math.abs(recommendedCalorieDelta) < 25) {
    summaryReason = `Your current ${currentTargets.calories.toLocaleString()} kcal target already matches your ${adaptiveTdee.toLocaleString()} kcal true expenditure at ${selectedRateLbs > 0 ? '+' : ''}${selectedRateLbs.toFixed(2)} lb/wk.`;
  } else if (recommendedCalorieDelta < 0) {
    summaryReason = `Trend weight & intake show true maintenance near ${adaptiveTdee.toLocaleString()} kcal (${metabolicAdaptationKcal >= 0 ? '+' : ''}${metabolicAdaptationKcal} vs formula). Trim ${Math.abs(recommendedCalorieDelta)} kcal/day to hold ${selectedRateLbs.toFixed(2)} lb/wk.`;
  } else {
    summaryReason = `Your metabolism is burning higher than formula (${adaptiveTdee.toLocaleString()} kcal/day, +${Math.max(0, metabolicAdaptationKcal)} kcal). Adding ${recommendedCalorieDelta} kcal/day keeps your ${selectedRateLbs > 0 ? '+' : ''}${selectedRateLbs.toFixed(2)} lb/wk pace dialed in.`;
  }

  return {
    state,
    confidencePct,
    priorTdee,
    adaptiveTdee,
    metabolicAdaptationKcal,
    uncertaintyKcal,
    trendWeightKg: Math.round(trendWeightKg * 100) / 100,
    latestRawWeightKg: Math.round(latestRawWeightKg * 100) / 100,
    scaleNoiseKg: Math.round((latestRawWeightKg - trendWeightKg) * 100) / 100,
    trendRateLbsPerWeek,
    validFoodDays,
    excludedPartialDays,
    weighInCount: allWeightDates.length,
    waterNoiseDaysDampened,
    baselineStepKcal,
    avgTefDeltaKcal,
    avgValidCaloriesIn,
    effectiveEnergyDensityKcalPerKg: effectiveDensityLast,
    selectedRateLbsPerWeek: selectedRateLbs,
    recommendedTargets,
    recommendedCalorieDelta,
    hasMeaningfulAdjustment,
    summaryReason,
    series,
  };
}
