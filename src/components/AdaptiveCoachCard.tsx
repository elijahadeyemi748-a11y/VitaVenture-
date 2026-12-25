import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Droplets,
  Flame,
  Footprints,
  Loader2,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { UnitSystem, UserBiometrics, UserTargets } from '../types/app';
import { AdaptiveExpenditureResult } from '../utils/adaptiveExpenditure';
import { parseApiJson } from '../utils/http';
import { formatWeight, kgToLbs } from '../utils/nutrition';

interface AdaptiveCoachCardProps {
  estimate: AdaptiveExpenditureResult;
  biometrics: UserBiometrics;
  currentTargets: UserTargets;
  unitSystem: UnitSystem;
  onApplyTargets: (nextBio: UserBiometrics, nextTargets: UserTargets) => Promise<void>;
}

interface AiCoachExplanation {
  headline: string;
  verdict: 'on_track' | 'adjust_down' | 'adjust_up' | 'calibrating';
  explanation: string;
  keyDrivers: string[];
  actionSteps: string[];
}

export const AdaptiveCoachCard: React.FC<AdaptiveCoachCardProps> = ({
  estimate,
  biometrics,
  currentTargets,
  unitSystem,
  onApplyTargets,
}) => {
  const [applying, setApplying] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiData, setAiData] = useState<AiCoachExplanation | null>(null);

  const stageMeta = useMemo(() => {
    if (estimate.state === 'locked_in') {
      return {
        label: 'Locked In',
        cls: 'border-[#2EE58B]/35 bg-[#2EE58B]/12 text-[#2EE58B]',
      };
    }
    if (estimate.state === 'adapting') {
      return {
        label: 'Adapting',
        cls: 'border-sky-400/35 bg-sky-500/12 text-sky-300',
      };
    }
    return {
      label: 'Calibrating',
      cls: 'border-amber-400/35 bg-amber-500/12 text-amber-300',
    };
  }, [estimate.state]);

  const chartData = useMemo(() => {
    const convert = (kg: number) =>
      unitSystem === 'imperial' ? kgToLbs(kg) : Math.round(kg * 100) / 100;
    return estimate.series
      .filter((p) => p.rawWeightKg !== null || estimate.weighInCount >= 2)
      .map((p) => ({
        date: p.label,
        trend: convert(p.trendWeightKg),
        raw: p.rawWeightKg !== null ? convert(p.rawWeightKg) : undefined,
      }));
  }, [estimate.series, estimate.weighInCount, unitSystem]);

  const handleApply = async () => {
    setApplying(true);
    setApplyError(null);
    setAppliedNotice(null);
    try {
      await onApplyTargets(biometrics, estimate.recommendedTargets);
      setAppliedNotice(
        `Applied ${estimate.recommendedTargets.calories.toLocaleString()} kcal · ${estimate.recommendedTargets.proteinG}g P / ${estimate.recommendedTargets.carbsG}g C / ${estimate.recommendedTargets.fatG}g F`
      );
    } catch (err: any) {
      setApplyError(err?.message || 'Could not apply adaptive targets.');
    } finally {
      setApplying(false);
    }
  };

  const handleExplainAi = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/adaptive-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: estimate.state,
          confidencePct: estimate.confidencePct,
          priorTdee: estimate.priorTdee,
          adaptiveTdee: estimate.adaptiveTdee,
          metabolicAdaptationKcal: estimate.metabolicAdaptationKcal,
          uncertaintyKcal: estimate.uncertaintyKcal,
          trendWeightKg: estimate.trendWeightKg,
          latestRawWeightKg: estimate.latestRawWeightKg,
          scaleNoiseKg: estimate.scaleNoiseKg,
          trendRateLbsPerWeek: estimate.trendRateLbsPerWeek,
          selectedRateLbsPerWeek: estimate.selectedRateLbsPerWeek,
          validFoodDays: estimate.validFoodDays,
          excludedPartialDays: estimate.excludedPartialDays,
          weighInCount: estimate.weighInCount,
          waterNoiseDaysDampened: estimate.waterNoiseDaysDampened,
          baselineStepKcal: estimate.baselineStepKcal,
          avgTefDeltaKcal: estimate.avgTefDeltaKcal,
          currentCalories: currentTargets.calories,
          recommendedCalories: estimate.recommendedTargets.calories,
          recommendedProteinG: estimate.recommendedTargets.proteinG,
          recommendedCarbsG: estimate.recommendedTargets.carbsG,
          recommendedFatG: estimate.recommendedTargets.fatG,
          unitSystem,
          primaryGoal: biometrics.primaryGoal || 'fat_loss',
        }),
      });
      const data = await parseApiJson(res, 'Could not analyze expenditure check-in.');
      setAiData(data);
    } catch (err: any) {
      setAiError(err?.message || 'Could not reach the adaptive AI coach right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const deltaCal = estimate.recommendedCalorieDelta;
  const adaptDelta = estimate.metabolicAdaptationKcal;
  const noiseDisplay =
    unitSystem === 'imperial'
      ? `${estimate.scaleNoiseKg >= 0 ? '+' : '−'}${Math.abs(kgToLbs(estimate.scaleNoiseKg)).toFixed(1)} lb`
      : `${estimate.scaleNoiseKg >= 0 ? '+' : '−'}${Math.abs(estimate.scaleNoiseKg).toFixed(1)} kg`;

  return (
    <div className="rounded-2xl border border-[#2EE58B]/20 bg-gradient-to-br from-[#0F1714] via-[#0D1311] to-[#111714] p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="h-4 w-4 text-[#2EE58B] shrink-0" />
            <h3 className="text-sm sm:text-base font-semibold text-[#F1F5F3]">
              Adaptive Expenditure Engine
            </h3>
            <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${stageMeta.cls}`}>
              {stageMeta.label} · {estimate.confidencePct}%
            </span>
          </div>
          <p className="text-xs text-[#9BB0A5]">
            Bayesian Kalman metabolism tracker with glycogen water dampening, exact TEF & step coupling.
          </p>
        </div>

        <button
          type="button"
          disabled={aiLoading}
          onClick={handleExplainAi}
          className="flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/12 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-sky-300" />}
          {aiLoading ? 'Analyzing…' : aiData ? 'Refresh AI Coach' : 'AI Coach Breakdown'}
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0A0E0C] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-[#6E8277]">
            <Flame className="h-3.5 w-3.5 text-[#2EE58B]" />
            True Maintenance
          </div>
          <div className="mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums text-[#2EE58B]">
            {estimate.adaptiveTdee.toLocaleString()}
            <span className="ml-1 text-[11px] font-normal text-[#6E8277]">kcal</span>
          </div>
          <div className="font-mono text-[10px] tabular-nums text-[#9BB0A5]">
            ±{estimate.uncertaintyKcal} kcal range
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0A0E0C] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-[#6E8277]">
            <Scale className="h-3.5 w-3.5 text-sky-400" />
            Trend Weight
          </div>
          <div className="mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums text-[#F1F5F3]">
            {formatWeight(estimate.trendWeightKg, unitSystem)}
          </div>
          <div className="font-mono text-[10px] tabular-nums text-[#9BB0A5]">
            Scale noise: {noiseDisplay}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0A0E0C] p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-[#6E8277]">
            {estimate.trendRateLbsPerWeek <= 0 ? (
              <TrendingDown className="h-3.5 w-3.5 text-sky-400" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
            )}
            Trend Pace
          </div>
          <div className="mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums text-[#F1F5F3]">
            {estimate.trendRateLbsPerWeek > 0 ? '+' : ''}
            {estimate.trendRateLbsPerWeek.toFixed(2)}
            <span className="ml-1 text-[11px] font-normal text-[#6E8277]">lb/wk</span>
          </div>
          <div className="font-mono text-[10px] tabular-nums text-[#9BB0A5]">
            Goal: {estimate.selectedRateLbsPerWeek > 0 ? '+' : ''}
            {estimate.selectedRateLbsPerWeek.toFixed(2)} lb/wk
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0A0E0C] p-3">
          <div className="text-[11px] text-[#6E8277]">vs. Formula TDEE</div>
          <div
            className={`mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums ${
              adaptDelta >= 0 ? 'text-[#2EE58B]' : 'text-amber-300'
            }`}
          >
            {adaptDelta >= 0 ? '+' : '−'}
            {Math.abs(adaptDelta)}
            <span className="ml-1 text-[11px] font-normal text-[#6E8277]">kcal</span>
          </div>
          <div className="font-mono text-[10px] tabular-nums text-[#9BB0A5]">
            Prior: {estimate.priorTdee.toLocaleString()} kcal
          </div>
        </div>
      </div>

      {/* Accuracy Telemetry Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-white/[0.06] bg-[#0A0E0C]/80 px-3 py-2 text-[11px] text-[#9BB0A5]">
        <span>
          Logs: <strong className="font-mono text-[#F1F5F3]">{estimate.validFoodDays} valid</strong>
          {estimate.excludedPartialDays > 0 ? ` (${estimate.excludedPartialDays} partial skipped)` : ''}
        </span>
        <span className="inline-flex items-center gap-1">
          <Droplets className="h-3 w-3 text-sky-400" />
          Water spikes filtered:{' '}
          <strong className="font-mono text-[#F1F5F3]">{estimate.waterNoiseDaysDampened}</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Footprints className="h-3 w-3 text-amber-400" />
          Step NEAT:{' '}
          <strong className="font-mono text-[#F1F5F3]">~{estimate.baselineStepKcal} kcal</strong>
        </span>
        <span>
          TEF bonus:{' '}
          <strong className="font-mono text-[#2EE58B]">
            {estimate.avgTefDeltaKcal >= 0 ? '+' : ''}
            {estimate.avgTefDeltaKcal} kcal
          </strong>
        </span>
      </div>

      {/* Raw vs Trend Weight Dual Chart */}
      {chartData.length >= 2 && estimate.weighInCount >= 2 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#9BB0A5]">Raw Scale vs. Dampened Trend Weight</span>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="text-[#2EE58B]">— Trend</span>
              <span className="text-sky-300">● Raw</span>
            </div>
          </div>
          <div className="h-44 w-full rounded-xl border border-white/[0.06] bg-[#0A0E0C] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid stroke="rgba(241,245,243,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#6E8277" fontSize={10} />
                <YAxis stroke="#6E8277" fontSize={10} domain={['dataMin - 1', 'dataMax + 1']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111714',
                    border: '1px solid rgba(241,245,243,0.12)',
                    borderRadius: '10px',
                    color: '#F1F5F3',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="trend"
                  name={unitSystem === 'imperial' ? 'Trend (lbs)' : 'Trend (kg)'}
                  stroke="#2EE58B"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="raw"
                  name={unitSystem === 'imperial' ? 'Raw (lbs)' : 'Raw (kg)'}
                  stroke="#38BDF8"
                  strokeWidth={1.2}
                  strokeOpacity={0.5}
                  connectNulls
                  dot={{ fill: '#38BDF8', r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Check-In Recommendation Row */}
      <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#111714] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#F1F5F3]">
            <span>Weekly Check-In Target:</span>
            <span className="font-mono text-[#2EE58B] tabular-nums">
              {estimate.recommendedTargets.calories.toLocaleString()} kcal
            </span>
            {Math.abs(deltaCal) >= 10 && (
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  deltaCal > 0 ? 'text-[#2EE58B]' : 'text-sky-300'
                }`}
              >
                ({deltaCal > 0 ? '+' : '−'}
                {Math.abs(deltaCal)} kcal vs current)
              </span>
            )}
          </div>
          <p className="text-xs text-[#9BB0A5] leading-relaxed">{estimate.summaryReason}</p>
        </div>

        <button
          type="button"
          disabled={applying || estimate.state === 'calibrating' || Math.abs(deltaCal) < 10}
          onClick={handleApply}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-[#2EE58B] px-4 py-2 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Check className="h-3.5 w-3.5" />
          {applying
            ? 'Applying…'
            : estimate.state === 'calibrating'
            ? 'Gathering Data'
            : Math.abs(deltaCal) < 10
            ? 'Already Matched'
            : 'Apply Target'}
        </button>
      </div>

      {applyError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {applyError}
        </div>
      )}
      {appliedNotice && (
        <div className="rounded-lg border border-[#2EE58B]/30 bg-[#2EE58B]/10 px-3 py-2 text-xs text-[#2EE58B]">
          {appliedNotice}
        </div>
      )}

      {/* Optional Gemini AI Breakdown */}
      {aiError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {aiError}
        </div>
      )}
      {aiData && (
        <div className="rounded-xl border border-sky-400/25 bg-[#0C141C] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
              <Sparkles className="h-3.5 w-3.5 text-sky-300" />
              {aiData.headline}
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#6E8277]">
              AI Coach
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#CBD5E1]">{aiData.explanation}</p>
          {aiData.keyDrivers.length > 0 && (
            <ul className="space-y-1 text-[11px] text-[#9BB0A5]">
              {aiData.keyDrivers.map((drv, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2EE58B]" />
                  <span>{drv}</span>
                </li>
              ))}
            </ul>
          )}
          {aiData.actionSteps.length > 0 && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 border-t border-white/[0.06] pt-2">
              {aiData.actionSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-[#E2E8F0]"
                >
                  {step}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
