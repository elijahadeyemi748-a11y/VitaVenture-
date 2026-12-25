import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus, Scale, SlidersHorizontal, Sparkles, TrendingDown, TrendingUp, X } from 'lucide-react';
import { UnitSystem, UserBiometrics, UserTargets } from '../types/app';
import {
  applySignedWeeklyRateLbs,
  calculateTargets,
  estimateTdee,
  getMacroPercentagesFromTargets,
  getSignedWeeklyRateLbs,
  KG_PER_LB,
  MACRO_BOUNDS,
  MACRO_PRESETS,
  MacroPercentages,
  rebalanceMacroPercentages,
} from '../utils/nutrition';
import { calculateTargetsFromExpenditure } from '../utils/adaptiveExpenditure';

interface WeightPaceScaleProps {
  rateLbs: number;
  onChangeRateLbs: (rateLbs: number) => void;
  unitSystem: UnitSystem;
  tdee?: number;
  tdeeSourceLabel?: string;
  resultingCalories?: number;
  currentWeightKg?: number;
  targetWeightKg?: number;
  compact?: boolean;
}

const PACE_PRESETS = [
  { value: -1.5, label: '-1.5' },
  { value: -1, label: '-1' },
  { value: -0.5, label: '-0.5' },
  { value: -0.25, label: '-0.25' },
  { value: 0, label: '0' },
  { value: 0.25, label: '+0.25' },
  { value: 0.5, label: '+0.5' },
  { value: 1, label: '+1' },
];

const SCALE_TICKS = Array.from({ length: 17 }, (_, i) => -2 + i * 0.25);

export const WeightPaceScale: React.FC<WeightPaceScaleProps> = ({
  rateLbs,
  onChangeRateLbs,
  unitSystem,
  tdee,
  tdeeSourceLabel,
  resultingCalories,
  currentWeightKg,
  targetWeightKg,
  compact = false,
}) => {
  const clamped = Math.min(2, Math.max(-2, Math.round(rateLbs * 4) / 4));
  const dailyDelta = Math.round(clamped * 500);
  const absRate = Math.abs(clamped);
  const isLoss = clamped < -0.01;
  const isGain = clamped > 0.01;

  const nudge = (delta: number) => {
    const next = Math.min(2, Math.max(-2, Math.round((clamped + delta) * 4) / 4));
    onChangeRateLbs(next);
  };

  const rateDisplay = useMemo(() => {
    if (!isLoss && !isGain) {
      return unitSystem === 'imperial' ? '0.00 lb/wk' : '0.00 kg/wk';
    }
    const sign = isGain ? '+' : '−';
    if (unitSystem === 'imperial') return `${sign}${absRate.toFixed(2)} lb/wk`;
    return `${sign}${(absRate * KG_PER_LB).toFixed(2)} kg/wk`;
  }, [absRate, isGain, isLoss, unitSystem]);

  const paceLabel = useMemo(() => {
    if (!isLoss && !isGain) return 'Maintain weight';
    if (isLoss) {
      if (absRate >= 1.75) return 'Aggressive loss';
      if (absRate >= 1.25) return 'Focused loss';
      if (absRate >= 0.75) return 'Steady loss';
      return 'Gentle loss';
    }
    if (absRate >= 1.75) return 'Aggressive gain';
    if (absRate >= 1.25) return 'Focused gain';
    if (absRate >= 0.75) return 'Steady gain';
    return 'Lean gain';
  }, [absRate, isGain, isLoss]);

  const accentHex = isLoss ? '#38BDF8' : isGain ? '#F5A623' : '#2EE58B';
  const sliderClass = isLoss
    ? 'vv-slider vv-slider-sky'
    : isGain
    ? 'vv-slider vv-slider-amber'
    : 'vv-slider vv-slider-emerald';

  // Build track fill starting from center (50% = 0 lb/wk) to thumb position
  const pct = ((clamped + 2) / 4) * 100;
  const startPct = Math.min(50, pct);
  const endPct = Math.max(50, pct);
  const trackStyle: React.CSSProperties = {
    background: `linear-gradient(to right, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.08) ${startPct}%, ${accentHex} ${startPct}%, ${accentHex} ${endPct}%, rgba(255,255,255,0.08) ${endPct}%, rgba(255,255,255,0.08) 100%)`,
  };

  // Optional ETA calculation when user has a target weight moving in the same direction
  const etaWeeks = useMemo(() => {
    if (!currentWeightKg || !targetWeightKg || absRate < 0.05) return null;
    const diffLbs = (targetWeightKg - currentWeightKg) / KG_PER_LB;
    if (isLoss && diffLbs >= -0.25) return null;
    if (isGain && diffLbs <= 0.25) return null;
    const weeks = Math.abs(diffLbs) / absRate;
    if (!Number.isFinite(weeks) || weeks > 500) return null;
    return Math.max(1, Math.round(weeks));
  }, [absRate, currentWeightKg, isGain, isLoss, targetWeightKg]);

  return (
    <div
      className={`rounded-xl border border-white/[0.08] bg-[#0A0E0C] ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${accentHex}1F`, color: accentHex }}
          >
            {isLoss ? (
              <TrendingDown className="h-4 w-4" />
            ) : isGain ? (
              <TrendingUp className="h-4 w-4" />
            ) : (
              <Scale className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F1F5F3]">
              Weekly Weight Pace{' '}
              <span className="font-mono text-[10px] font-normal text-[#6E8277]">(0.25 steps)</span>
            </div>
            <div className="text-[11px] text-[#6E8277]">
              {paceLabel}
              {etaWeeks !== null ? ` · ~${etaWeeks} wk to goal` : ''}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div
            className="font-mono text-sm sm:text-base font-semibold tabular-nums"
            style={{ color: accentHex }}
          >
            {rateDisplay}
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#9BB0A5]">
            {dailyDelta === 0
              ? '0 kcal/day'
              : `${dailyDelta > 0 ? '+' : '−'}${Math.abs(dailyDelta)} kcal/day`}
          </div>
        </div>
      </div>

      {/* Tactile −0.25 / Slider / +0.25 Control Row */}
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={clamped <= -2}
            onClick={() => nudge(-0.25)}
            aria-label="Decrease weekly rate by 0.25 pounds per week"
            className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-white/[0.12] bg-[#111714] px-2 font-mono text-[11px] font-semibold text-[#F1F5F3] hover:border-[#38BDF8]/60 hover:text-[#38BDF8] disabled:opacity-35 transition-colors"
          >
            <Minus className="h-3 w-3" />
            0.25
          </button>

          <div className="relative flex-1 flex items-center py-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-3.5 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/35"
            />
            <input
              type="range"
              min={-2}
              max={2}
              step={0.25}
              value={clamped}
              aria-label="Weekly weight loss or gain rate in 0.25 pound per week steps"
              onChange={(e) => onChangeRateLbs(Number(e.target.value))}
              style={trackStyle}
              className={`${sliderClass} w-full`}
            />
          </div>

          <button
            type="button"
            disabled={clamped >= 2}
            onClick={() => nudge(0.25)}
            aria-label="Increase weekly rate by 0.25 pounds per week"
            className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-white/[0.12] bg-[#111714] px-2 font-mono text-[11px] font-semibold text-[#F1F5F3] hover:border-[#F5A623]/60 hover:text-[#F5A623] disabled:opacity-35 transition-colors"
          >
            <Plus className="h-3 w-3" />
            0.25
          </button>
        </div>

        {/* Fine 0.25-lb tick scale */}
        <div className="px-[58px] flex items-center justify-between" aria-hidden="true">
          {SCALE_TICKS.map((tick) => {
            const isWhole = Math.abs(tick % 1) < 0.01;
            const isHalf = !isWhole && Math.abs(tick % 0.5) < 0.01;
            const active = Math.abs(clamped - tick) < 0.01;
            return (
              <span
                key={tick}
                className="w-[1px] rounded-full transition-colors"
                style={{
                  height: isWhole ? '8px' : isHalf ? '5px' : '3px',
                  backgroundColor: active
                    ? accentHex
                    : isWhole
                    ? 'rgba(255,255,255,0.35)'
                    : 'rgba(255,255,255,0.14)',
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[#6E8277]">
          <span>{unitSystem === 'imperial' ? '−2.00 lb' : '−0.91 kg'}</span>
          <span>{unitSystem === 'imperial' ? '−1.00' : '−0.45'}</span>
          <span className="text-[#9BB0A5]">Maintain</span>
          <span>{unitSystem === 'imperial' ? '+1.00' : '+0.45'}</span>
          <span>{unitSystem === 'imperial' ? '+2.00 lb' : '+0.91 kg'}</span>
        </div>
      </div>

      {/* Quick 0.25-friendly Presets */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1">
        {PACE_PRESETS.map((p) => {
          const active = Math.abs(clamped - p.value) < 0.01;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => onChangeRateLbs(p.value)}
              className={`rounded-lg py-1.5 font-mono text-[10px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border border-white/25 text-[#07110C] font-semibold'
                  : 'border border-white/[0.08] bg-[#111714] text-[#9BB0A5] hover:text-[#F1F5F3]'
              }`}
              style={active ? { backgroundColor: accentHex, borderColor: accentHex } : undefined}
            >
              {p.value === 0 ? '0' : p.label}
            </button>
          );
        })}
      </div>

      {/* Live Calorie Summary */}
      {(typeof tdee === 'number' || typeof resultingCalories === 'number') && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
          {typeof tdee === 'number' && (
            <span className="font-mono tabular-nums text-[#6E8277]">
              {tdeeSourceLabel || 'Maintenance'}:{' '}
              <span className="text-[#9BB0A5]">{tdee.toLocaleString()} kcal</span>
            </span>
          )}
          {typeof resultingCalories === 'number' && (
            <span className="font-mono tabular-nums text-[#9BB0A5]">
              Daily Goal:{' '}
              <span className="font-semibold text-[#2EE58B]">
                {resultingCalories.toLocaleString()} kcal
              </span>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface MacroSplitScaleProps {
  macros: MacroPercentages;
  calories: number;
  onChangeMacros: (next: MacroPercentages) => void;
  compact?: boolean;
}

export const MacroSplitScale: React.FC<MacroSplitScaleProps> = ({
  macros,
  calories,
  onChangeMacros,
  compact = false,
}) => {
  const safeCalories = Math.max(800, calories || 2000);
  const totalPct = macros.proteinPct + macros.carbsPct + macros.fatPct;

  const proteinG = Math.round(((safeCalories * macros.proteinPct) / 100) / 4);
  const carbsG = Math.round(((safeCalories * macros.carbsPct) / 100) / 4);
  const fatG = Math.round(((safeCalories * macros.fatPct) / 100) / 9);

  const rows: Array<{
    key: keyof MacroPercentages;
    label: string;
    grams: number;
    kcal: number;
    color: string;
    sliderClass: string;
    bounds: { min: number; max: number };
  }> = [
    {
      key: 'proteinPct',
      label: 'Protein',
      grams: proteinG,
      kcal: Math.round((safeCalories * macros.proteinPct) / 100),
      color: '#2EE58B',
      sliderClass: 'vv-slider vv-slider-emerald',
      bounds: MACRO_BOUNDS.proteinPct,
    },
    {
      key: 'carbsPct',
      label: 'Carbs',
      grams: carbsG,
      kcal: Math.round((safeCalories * macros.carbsPct) / 100),
      color: '#38BDF8',
      sliderClass: 'vv-slider vv-slider-sky',
      bounds: MACRO_BOUNDS.carbsPct,
    },
    {
      key: 'fatPct',
      label: 'Fat',
      grams: fatG,
      kcal: Math.round((safeCalories * macros.fatPct) / 100),
      color: '#F5A623',
      sliderClass: 'vv-slider vv-slider-amber',
      bounds: MACRO_BOUNDS.fatPct,
    },
  ];

  return (
    <div
      className={`rounded-xl border border-white/[0.08] bg-[#0A0E0C] ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2EE58B]/15 text-[#2EE58B]">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F1F5F3]">Macro Percentage Split</div>
            <div className="text-[11px] text-[#6E8277]">
              Auto-balances to 100% of {safeCalories.toLocaleString()} kcal
            </div>
          </div>
        </div>
        <span className="font-mono text-xs font-semibold tabular-nums text-[#2EE58B] shrink-0">
          {totalPct}%
        </span>
      </div>

      {/* Stacked 3-color proportional bar */}
      <div className="space-y-1.5">
        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[#111714] border border-white/[0.06]">
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${macros.proteinPct}%`, backgroundColor: '#2EE58B' }}
            title={`Protein ${macros.proteinPct}%`}
          />
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${macros.carbsPct}%`, backgroundColor: '#38BDF8' }}
            title={`Carbs ${macros.carbsPct}%`}
          />
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${macros.fatPct}%`, backgroundColor: '#F5A623' }}
            title={`Fat ${macros.fatPct}%`}
          />
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
          <span className="text-[#2EE58B]">P {macros.proteinPct}% · {proteinG}g</span>
          <span className="text-[#38BDF8]">C {macros.carbsPct}% · {carbsG}g</span>
          <span className="text-[#F5A623]">F {macros.fatPct}% · {fatG}g</span>
        </div>
      </div>

      {/* Individual Macro Sliders */}
      <div className="space-y-3">
        {rows.map((row) => {
          const val = macros[row.key];
          const fillPct = ((val - row.bounds.min) / (row.bounds.max - row.bounds.min)) * 100;
          const trackStyle: React.CSSProperties = {
            background: `linear-gradient(to right, ${row.color} 0%, ${row.color} ${fillPct}%, rgba(255,255,255,0.08) ${fillPct}%, rgba(255,255,255,0.08) 100%)`,
          };
          return (
            <div key={row.key} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium" style={{ color: row.color }}>
                  {row.label}
                </span>
                <div className="font-mono tabular-nums text-[#F1F5F3]">
                  <span className="font-semibold">{val}%</span>{' '}
                  <span className="text-[#9BB0A5]">· {row.grams}g</span>{' '}
                  <span className="text-[10px] text-[#6E8277]">({row.kcal} kcal)</span>
                </div>
              </div>
              <input
                type="range"
                min={row.bounds.min}
                max={row.bounds.max}
                step={1}
                value={val}
                aria-label={`${row.label} percentage`}
                onChange={(e) =>
                  onChangeMacros(rebalanceMacroPercentages(macros, row.key, Number(e.target.value)))
                }
                style={trackStyle}
                className={`${row.sliderClass} w-full`}
              />
            </div>
          );
        })}
      </div>

      {/* Quick Split Presets */}
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {MACRO_PRESETS.map((preset) => {
          const active =
            macros.proteinPct === preset.macros.proteinPct &&
            macros.carbsPct === preset.macros.carbsPct &&
            macros.fatPct === preset.macros.fatPct;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChangeMacros({ ...preset.macros })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#2EE58B]/20 text-[#2EE58B] border border-[#2EE58B]/45'
                  : 'bg-[#111714] text-[#9BB0A5] border border-white/[0.08] hover:text-[#F1F5F3]'
              }`}
            >
              {preset.label}{' '}
              <span className="font-mono text-[10px] opacity-75">
                {preset.macros.proteinPct}/{preset.macros.carbsPct}/{preset.macros.fatPct}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface GoalScalesEditorProps {
  biometrics: UserBiometrics;
  targets: UserTargets;
  unitSystem: UnitSystem;
  onSave: (nextBio: UserBiometrics, nextTargets: UserTargets) => Promise<void>;
  onClose?: () => void;
  title?: string;
  adaptiveTdee?: number;
  adaptiveConfidencePct?: number;
  adaptiveState?: 'calibrating' | 'adapting' | 'locked_in';
}

export const GoalScalesEditor: React.FC<GoalScalesEditorProps> = ({
  biometrics,
  targets,
  unitSystem,
  onSave,
  onClose,
  title,
  adaptiveTdee,
  adaptiveConfidencePct = 0,
  adaptiveState = 'calibrating',
}) => {
  const canUseAdaptive = typeof adaptiveTdee === 'number' && adaptiveTdee > 800 && adaptiveState !== 'calibrating';
  const [rateLbs, setRateLbs] = useState<number>(() => getSignedWeeklyRateLbs(biometrics));
  const [macros, setMacros] = useState<MacroPercentages>(() =>
    getMacroPercentagesFromTargets(targets)
  );
  const [useAdaptive, setUseAdaptive] = useState<boolean>(canUseAdaptive);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formulaTdee = useMemo(() => estimateTdee(biometrics), [biometrics]);
  const activeTdee = canUseAdaptive && useAdaptive && adaptiveTdee ? adaptiveTdee : formulaTdee;
  const previewBio = useMemo(
    () => applySignedWeeklyRateLbs(biometrics, rateLbs),
    [biometrics, rateLbs]
  );
  const previewTargets = useMemo(() => {
    if (canUseAdaptive && useAdaptive && adaptiveTdee) {
      return calculateTargetsFromExpenditure(previewBio, adaptiveTdee, rateLbs, macros);
    }
    return calculateTargets(previewBio, macros);
  }, [adaptiveTdee, canUseAdaptive, macros, previewBio, rateLbs, useAdaptive]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      await onSave(previewBio, previewTargets);
      setSavedNotice(
        `Saved ${previewTargets.calories.toLocaleString()} kcal · ${macros.proteinPct}P/${macros.carbsPct}C/${macros.fatPct}F`
      );
      if (onClose) {
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save your updated goals.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {title && (
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F1F5F3]">{title}</h2>
            <p className="text-xs text-[#6E8277]">
              Adjust your weekly pace in 0.25 lb increments and dial in your daily macro split.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close goal scales"
              className="rounded-lg p-1.5 text-[#6E8277] hover:bg-white/[0.06] hover:text-[#F1F5F3]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {canUseAdaptive && adaptiveTdee && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2EE58B]/20 bg-[#2EE58B]/[0.05] px-3 py-2">
          <div className="flex items-center gap-2 text-xs text-[#F1F5F3] min-w-0">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#2EE58B]" />
            <span className="truncate">
              Adaptive Engine:{' '}
              <strong className="font-mono tabular-nums text-[#2EE58B]">
                {adaptiveTdee.toLocaleString()} kcal
              </strong>{' '}
              <span className="text-[#9BB0A5]">({adaptiveConfidencePct}% confidence)</span>
            </span>
          </div>
          <div className="flex items-center rounded-lg border border-white/[0.1] bg-[#0A0E0C] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setUseAdaptive(true)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                useAdaptive ? 'bg-[#2EE58B] text-[#07110C]' : 'text-[#9BB0A5] hover:text-[#F1F5F3]'
              }`}
            >
              Adaptive
            </button>
            <button
              type="button"
              onClick={() => setUseAdaptive(false)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                !useAdaptive ? 'bg-[#1E2B25] text-[#F1F5F3]' : 'text-[#9BB0A5] hover:text-[#F1F5F3]'
              }`}
            >
              Formula
            </button>
          </div>
        </div>
      )}

      {/* Live Preview Header */}
      <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/[0.08] bg-[#17201C]/70 p-3 text-center">
        <div>
          <div className="text-[10px] text-[#6E8277]">Calories</div>
          <div className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#F1F5F3]">
            {previewTargets.calories.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#2EE58B]">Protein</div>
          <div className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#2EE58B]">
            {previewTargets.proteinG}g
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#38BDF8]">Carbs</div>
          <div className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#38BDF8]">
            {previewTargets.carbsG}g
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#F5A623]">Fat</div>
          <div className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#F5A623]">
            {previewTargets.fatG}g
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <WeightPaceScale
          rateLbs={rateLbs}
          onChangeRateLbs={(r) => {
            setRateLbs(r);
            setSavedNotice(null);
          }}
          unitSystem={unitSystem}
          tdee={activeTdee}
          tdeeSourceLabel={canUseAdaptive && useAdaptive ? 'Adaptive Maintenance' : 'Formula Maintenance'}
          resultingCalories={previewTargets.calories}
          currentWeightKg={biometrics.weightKg}
          targetWeightKg={biometrics.targetWeightKg}
        />

        <MacroSplitScale
          macros={macros}
          calories={previewTargets.calories}
          onChangeMacros={(m) => {
            setMacros(m);
            setSavedNotice(null);
          }}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-lg border border-[#2EE58B]/30 bg-[#2EE58B]/10 px-3 py-2 text-xs text-[#2EE58B]">
          {savedNotice}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-[#9BB0A5] hover:text-[#F1F5F3]"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex items-center gap-1.5 rounded-lg bg-[#2EE58B] px-5 py-2 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          {saving ? 'Saving…' : 'Save Goals & Macros'}
        </button>
      </div>
    </div>
  );
};
