import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Droplets,
  Footprints,
  Info,
  Lock,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Smartphone,
  SunMedium,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DailyLog, UnitSystem, UserProfile } from '../types/app';
import {
  estimateStepCalories,
  formatWater,
  mlToOz,
  ozToMl,
  sanitizeDecimalInput,
  stepsToDistance,
} from '../utils/nutrition';

import {
  STEP_SENSITIVITY_CONFIG,
  StepPermissionState,
  StepSensitivity,
} from '../hooks/useAutoStepTracker';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ActivityPageProps {
  profile: UserProfile;
  todayLog: DailyLog;
  recentLogs: DailyLog[];
  onAddWater: (ml: number, label: string) => Promise<void>;
  onRemoveWaterEvent: (eventId: string) => Promise<void>;
  onSetSteps: (steps: number) => Promise<void>;
  onChangeUnitSystem: (unit: UnitSystem) => Promise<void>;
  stepTracker: {
    supported: boolean;
    alwaysOn: boolean;
    permission: StepPermissionState;
    active: boolean;
    sensorLive: boolean;
    needsSessionGesture: boolean;
    statusMessage: string | null;
    sessionSteps: number;
    lastPeak: number;
    sensitivity: StepSensitivity;
    onChangeSensitivity: (next: StepSensitivity) => void;
    wakeLockSupported: boolean;
    keepScreenOn: boolean;
    wakeLockActive: boolean;
    onToggleKeepScreenOn: () => void;
    audioKeepAlive: boolean;
    audioKeepAliveActive: boolean;
    onToggleAudioKeepAlive: () => void;
    onEnterPocketMode: () => Promise<void>;
    onToggleAlwaysOn: (next?: boolean) => Promise<void>;
    onEnable: () => Promise<boolean>;
    onPause: () => void;
  };
}

export const ActivityPage: React.FC<ActivityPageProps> = ({
  profile,
  todayLog,
  recentLogs,
  onAddWater,
  onRemoveWaterEvent,
  onSetSteps,
  onChangeUnitSystem,
  stepTracker,
}) => {
  const unit = profile.unitSystem;
  const pwaInstall = usePWAInstall();
  const [customWater, setCustomWater] = useState('');
  const [customSteps, setCustomSteps] = useState('');
  const [showHealthGuide, setShowHealthGuide] = useState(false);
  const [showPwaGuide, setShowPwaGuide] = useState(false);
  const [copiedSyncUrl, setCopiedSyncUrl] = useState(false);

  const syncUrlTemplate =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?source=apple_health&syncSteps=`
      : 'https://your-app-url/?source=apple_health&syncSteps=';

  const handleCopySyncUrl = async () => {
    try {
      await navigator.clipboard.writeText(syncUrlTemplate);
      setCopiedSyncUrl(true);
      window.setTimeout(() => setCopiedSyncUrl(false), 2500);
    } catch {
      setCopiedSyncUrl(false);
    }
  };

  const waterPct = Math.min(100, Math.round((todayLog.waterMl / Math.max(1, profile.targets.waterMl)) * 100));
  const stepPct = Math.min(100, Math.round((todayLog.steps / Math.max(1, profile.targets.steps)) * 100));
  const dist = stepsToDistance(todayLog.steps, profile.biometrics.heightCm, unit);
  const burnedKcal = estimateStepCalories(todayLog.steps, profile.biometrics.weightKg);

  // Quick-add buttons tailored to unit system
  const waterPresets =
    unit === 'imperial'
      ? [
          { label: '+8 oz', sub: 'Cup', ml: ozToMl(8) },
          { label: '+12 oz', sub: 'Can', ml: ozToMl(12) },
          { label: '+16 oz', sub: 'Bottle', ml: ozToMl(16) },
          { label: '+32 oz', sub: 'Flask', ml: ozToMl(32) },
        ]
      : [
          { label: '+250 ml', sub: 'Glass', ml: 250 },
          { label: '+350 ml', sub: 'Mug', ml: 350 },
          { label: '+500 ml', sub: 'Bottle', ml: 500 },
          { label: '+1000 ml', sub: '1 Liter', ml: 1000 },
        ];

  const handleCustomWaterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customWater);
    if (!Number.isFinite(val) || val <= 0) return;
    const ml = unit === 'imperial' ? ozToMl(val) : Math.round(val);
    const label = unit === 'imperial' ? `${val} oz` : `${Math.round(val)} ml`;
    await onAddWater(ml, label);
    setCustomWater('');
  };

  const handleCustomStepsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customSteps);
    if (!Number.isFinite(val) || val < 0) return;
    await onSetSteps(Math.round(val));
    setCustomSteps('');
  };

  const toggleMotionPedometer = async () => {
    if (stepTracker.active && !stepTracker.needsSessionGesture) {
      stepTracker.onPause();
      return;
    }
    await stepTracker.onEnable();
  };

  const chartData = useMemo(() => {
    return recentLogs.map((l) => ({
      date: l.date.slice(5),
      water: unit === 'imperial' ? mlToOz(l.waterMl) : Math.round(l.waterMl),
      steps: l.steps,
    }));
  }, [recentLogs, unit]);

  // SVG Ring Math for Steps
  const ringR = 64;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (stepPct / 100) * ringCirc;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F1F5F3]">
            Water & Step Tracker
          </h1>
          <p className="mt-1 text-sm text-[#9BB0A5]">
            Track hydration in fluid ounces or milliliters and monitor daily steps, distance, and active calorie burn.
          </p>
        </div>
        <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#111714] p-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeUnitSystem('imperial')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              unit === 'imperial'
                ? 'bg-[#2EE58B] text-[#07110C]'
                : 'text-[#9BB0A5] hover:text-[#F1F5F3]'
            }`}
          >
            Imperial (oz · mi)
          </button>
          <button
            type="button"
            onClick={() => onChangeUnitSystem('metric')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              unit === 'metric'
                ? 'bg-[#2EE58B] text-[#07110C]'
                : 'text-[#9BB0A5] hover:text-[#F1F5F3]'
            }`}
          >
            Metric (ml · km)
          </button>
        </div>
      </div>

      {/* Main Twin Trackers */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Water Tracker */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                <Droplets className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#F1F5F3]">Hydration</h2>
                <p className="text-xs text-[#6E8277]">
                  Goal: {formatWater(profile.targets.waterMl, unit)} (
                  {unit === 'imperial'
                    ? `${Math.round(profile.targets.waterMl)} ml`
                    : `${mlToOz(profile.targets.waterMl)} oz`}
                  )
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-2xl font-semibold tabular-nums text-sky-400">
                {formatWater(todayLog.waterMl, unit)}
              </div>
              <div className="font-mono text-xs tabular-nums text-[#6E8277]">{waterPct}%</div>
            </div>
          </div>

          {/* Animated hydration bar */}
          <div className="space-y-2">
            <div className="h-4 w-full overflow-hidden rounded-full bg-[#0A0E0C] border border-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
            <div className="flex justify-between font-mono text-[11px] tabular-nums text-[#6E8277]">
              <span>
                {unit === 'imperial'
                  ? `${todayLog.waterMl} ml logged`
                  : `${mlToOz(todayLog.waterMl)} oz logged`}
              </span>
              <span>
                {todayLog.waterMl >= profile.targets.waterMl
                  ? 'Daily goal reached'
                  : `${formatWater(profile.targets.waterMl - todayLog.waterMl, unit)} remaining`}
              </span>
            </div>
          </div>

          {/* Quick-Add Presets */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            {waterPresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onAddWater(p.ml, p.label.replace('+', ''))}
                className="flex flex-col items-center rounded-xl border border-white/[0.08] bg-[#17201C] py-2.5 sm:py-3 px-1.5 sm:px-2 transition-colors hover:border-sky-400/50 hover:bg-[#1A282D]"
              >
                <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-[#F1F5F3] whitespace-nowrap">
                  {p.label}
                </span>
                <span className="mt-0.5 text-[10px] sm:text-[11px] text-[#6E8277]">{p.sub}</span>
              </button>
            ))}
          </div>

          {/* Custom Add */}
          <form onSubmit={handleCustomWaterSubmit} className="flex gap-2">
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={customWater}
              onChange={(e) => setCustomWater(sanitizeDecimalInput(e.target.value, 6))}
              placeholder={unit === 'imperial' ? 'Custom amount (oz)' : 'Custom amount (ml)'}
              className="min-w-0 flex-1 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#06131A] hover:bg-sky-400 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Water
            </button>
          </form>

          {/* Recent Drinks */}
          <div className="border-t border-white/[0.06] pt-4">
            <div className="mb-2 text-xs font-medium text-[#6E8277]">Today’s Drink Log</div>
            {todayLog.waterEvents.length > 0 ? (
              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {[...todayLog.waterEvents].reverse().map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded-lg bg-[#0A0E0C] px-3 py-1.5 text-xs"
                  >
                    <span className="font-mono tabular-nums text-[#F1F5F3]">
                      {formatWater(ev.ml, unit)}{' '}
                      <span className="text-[#6E8277]">· {ev.time}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveWaterEvent(ev.id)}
                      aria-label="Remove water entry"
                      className="text-[#6E8277] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#6E8277]">No water logged yet today.</p>
            )}
          </div>
        </div>

        {/* Step Tracker */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2EE58B]/15 text-[#2EE58B]">
                <Footprints className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#F1F5F3]">Step Counter</h2>
                <p className="text-xs text-[#6E8277]">
                  Goal: {profile.targets.steps.toLocaleString()} steps
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepTracker.onEnterPocketMode()}
                className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" />
                Pocket Mode
              </button>
              <button
                type="button"
                onClick={toggleMotionPedometer}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  stepTracker.active && !stepTracker.needsSessionGesture
                    ? 'border-[#2EE58B]/50 bg-[#2EE58B]/15 text-[#2EE58B]'
                    : stepTracker.needsSessionGesture
                    ? 'border-[#F5A623]/50 bg-[#F5A623]/15 text-[#F5A623]'
                    : 'border-white/[0.12] bg-[#17201C] text-[#F1F5F3] hover:bg-[#1E2A25]'
                }`}
              >
                {stepTracker.active && !stepTracker.needsSessionGesture ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {stepTracker.needsSessionGesture
                  ? 'Tap to Connect'
                  : stepTracker.active
                  ? 'Always-On Live'
                  : 'Resume Steps'}
              </button>
            </div>
          </div>

          {/* Always-On Controls: Auto-Restart + Keep Screen On + No-Sleep Guard + Sensitivity + Live Signal */}
          <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0A0E0C] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    stepTracker.active && stepTracker.sensorLive
                      ? 'bg-[#2EE58B] animate-pulse'
                      : stepTracker.active && !stepTracker.needsSessionGesture
                      ? 'bg-sky-400'
                      : stepTracker.needsSessionGesture
                      ? 'bg-[#F5A623]'
                      : 'bg-[#4B5D54]'
                  }`}
                />
                <span className="font-medium text-[#F1F5F3]">
                  {stepTracker.active && stepTracker.sensorLive
                    ? 'Walking Live'
                    : stepTracker.needsSessionGesture
                    ? 'Tap Once to Connect Sensor'
                    : stepTracker.active
                    ? 'Always-On Standby'
                    : 'Paused for Session'}
                </span>
                {stepTracker.sessionSteps > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-[#2EE58B]">
                    +{stepTracker.sessionSteps}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => stepTracker.onToggleAlwaysOn()}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  stepTracker.alwaysOn
                    ? 'border-[#2EE58B]/40 bg-[#2EE58B]/12 text-[#2EE58B]'
                    : 'border-white/[0.1] bg-[#141B18] text-[#9BB0A5] hover:text-[#F1F5F3]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Always-On: {stepTracker.alwaysOn ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Keep-Awake & Pocket Tools */}
            <div className="flex flex-wrap gap-1.5">
              {stepTracker.wakeLockSupported && (
                <button
                  type="button"
                  onClick={stepTracker.onToggleKeepScreenOn}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    stepTracker.keepScreenOn
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                      : 'border-white/[0.1] bg-[#141B18] text-[#9BB0A5] hover:text-[#F1F5F3]'
                  }`}
                >
                  <SunMedium className="h-3.5 w-3.5" />
                  {stepTracker.keepScreenOn
                    ? stepTracker.wakeLockActive
                      ? 'Wake Lock: Active'
                      : 'Auto Wake Lock: ON'
                    : 'Auto Wake Lock: OFF'}
                </button>
              )}

              <button
                type="button"
                onClick={stepTracker.onToggleAudioKeepAlive}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  stepTracker.audioKeepAlive
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                    : 'border-white/[0.1] bg-[#141B18] text-[#9BB0A5] hover:text-[#F1F5F3]'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                {stepTracker.audioKeepAlive
                  ? stepTracker.audioKeepAliveActive
                    ? 'No-Sleep Guard: Live'
                    : 'No-Sleep Guard: ON'
                  : 'No-Sleep Guard: OFF'}
              </button>
            </div>

            {/* Subtle live motion bar */}
            {stepTracker.active && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2EE58B] to-sky-400 transition-all duration-150"
                  style={{ width: `${Math.max(stepTracker.sensorLive ? 4 : 0, stepTracker.lastPeak)}%` }}
                />
              </div>
            )}

            {/* Sensitivity Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-[#6E8277]">Stride sensitivity</span>
              <div className="flex items-center gap-1 rounded-lg bg-[#111714] p-0.5 border border-white/[0.06]">
                {(['sensitive', 'balanced', 'strict'] as StepSensitivity[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => stepTracker.onChangeSensitivity(mode)}
                    className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                      stepTracker.sensitivity === mode
                        ? 'bg-[#2EE58B] text-[#07110C]'
                        : 'text-[#6E8277] hover:text-[#F1F5F3]'
                    }`}
                  >
                    {STEP_SENSITIVITY_CONFIG[mode].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 border-t border-white/[0.06] pt-2 text-[11px] leading-relaxed text-[#9BB0A5]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6E8277]" />
              <div>
                <span>
                  {stepTracker.statusMessage ||
                    'Always-On starts automatically on every visit and stays armed across all tabs.'}
                </span>
                <div className="mt-0.5 text-[#6E8277]">
                  Use <strong className="text-[#9BB0A5]">Pocket Mode</strong> before putting your phone in your pocket—it dims your screen pitch-black and holds Wake Lock so auto-lock never interrupts your walk.
                </div>
              </div>
            </div>
          </div>

          {/* Standalone App Install Prompt (Best for uninterrupted Always-On sensors) */}
          {!pwaInstall.isInstalled && (pwaInstall.isInstallable || pwaInstall.isIOS) && (
            <div className="rounded-xl border border-[#2EE58B]/25 bg-[#0F1B15] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F1F5F3]">
                    Install as Home Screen App
                  </div>
                  <div className="text-[10px] text-[#9BB0A5]">
                    Prevents browser tab suspension &amp; keeps Always-On sensors reliable
                  </div>
                </div>
                {pwaInstall.isInstallable ? (
                  <button
                    type="button"
                    onClick={() => pwaInstall.install()}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-[#2EE58B] px-2.5 py-1.5 text-[11px] font-semibold text-[#07110C] hover:bg-[#25CC7A]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Install
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPwaGuide((v) => !v)}
                    className="shrink-0 rounded-lg border border-[#2EE58B]/35 bg-[#2EE58B]/15 px-2.5 py-1 text-[11px] font-medium text-[#2EE58B]"
                  >
                    {showPwaGuide ? 'Hide' : 'How to Add'}
                  </button>
                )}
              </div>
              {showPwaGuide && pwaInstall.isIOS && (
                <div className="mt-2 border-t border-white/[0.08] pt-2 text-[11px] leading-relaxed text-[#9BB0A5]">
                  Open this page in <strong className="text-[#F1F5F3]">Safari</strong>, tap the{' '}
                  <strong className="text-[#F1F5F3]">Share</strong> icon, then choose{' '}
                  <strong className="text-[#F1F5F3]">Add to Home Screen</strong>.
                </div>
              )}
            </div>
          )}

          {/* 24/7 Background Health App Sync (iPhone & Android) */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0E0C] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowHealthGuide((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Smartphone className="h-4 w-4 shrink-0 text-[#2EE58B]" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F1F5F3] truncate">
                    24/7 Background Sync (Apple Health &amp; Google Fit)
                  </div>
                  <div className="text-[10px] text-[#6E8277] truncate">
                    Counts steps even when your phone is locked or closed
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-[#2EE58B]/30 bg-[#2EE58B]/10 px-2 py-0.5 text-[10px] font-medium text-[#2EE58B]">
                {showHealthGuide ? 'Hide' : 'Setup'}
              </span>
            </button>

            {showHealthGuide && (
              <div className="border-t border-white/[0.06] px-3 py-3 space-y-3 text-[11px] text-[#9BB0A5]">
                <div>
                  <div className="mb-1 text-[11px] font-semibold text-[#F1F5F3]">
                    iPhone / Apple Watch (Shortcuts)
                  </div>
                  <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                    <li>
                      Open <strong className="text-[#F1F5F3]">Shortcuts</strong> → tap <strong className="text-[#F1F5F3]">+</strong>.
                    </li>
                    <li>
                      Add <strong className="text-[#F1F5F3]">Find Health Samples</strong> → Type: <strong className="text-[#F1F5F3]">Steps</strong> → Start Date: <strong className="text-[#F1F5F3]">Today</strong>.
                    </li>
                    <li>
                      Add <strong className="text-[#F1F5F3]">Calculate Statistics</strong> → <strong className="text-[#F1F5F3]">Sum</strong>.
                    </li>
                    <li>
                      Add <strong className="text-[#F1F5F3]">Open URLs</strong> with the link below + the <strong className="text-[#F1F5F3]">Sum</strong> variable.
                    </li>
                  </ol>
                </div>

                <div className="border-t border-white/[0.06] pt-2">
                  <div className="mb-1 text-[11px] font-semibold text-[#F1F5F3]">
                    Android (Google Fit / Health Connect)
                  </div>
                  <p className="leading-relaxed">
                    Open your Health Connect / Google Fit total for today and paste it in <strong className="text-[#F1F5F3]">Sync Steps</strong> below, or use an automation app (MacroDroid / Tasker) to open the same link with today&apos;s step count.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#111714] p-2">
                  <code className="min-w-0 flex-1 truncate font-mono text-[10px] text-[#2EE58B]">
                    {syncUrlTemplate}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySyncUrl}
                    className="flex shrink-0 items-center gap-1 rounded-md bg-[#17201C] px-2 py-1 text-[10px] font-medium text-[#F1F5F3] hover:bg-[#2EE58B] hover:text-[#07110C] transition-colors"
                  >
                    {copiedSyncUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedSyncUrl ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Ring & Metrics */}
          <div className="flex flex-col items-center gap-4 sm:gap-5 sm:flex-row">
            <div className="relative h-32 w-32 sm:h-40 sm:w-40 shrink-0">
              <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={ringR}
                  fill="none"
                  stroke="#0A0E0C"
                  strokeWidth="12"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={ringR}
                  fill="none"
                  stroke="#2EE58B"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-semibold tabular-nums text-[#F1F5F3]">
                  {todayLog.steps.toLocaleString()}
                </span>
                <span className="text-[11px] text-[#6E8277]">steps ({stepPct}%)</span>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-[#0A0E0C] p-3 border border-white/[0.06]">
                <div className="text-xs text-[#6E8277]">Distance</div>
                <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F1F5F3]">
                  {dist.label}
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0E0C] p-3 border border-white/[0.06]">
                <div className="text-xs text-[#6E8277]">Active Burn</div>
                <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F5A623]">
                  +{burnedKcal} kcal
                </div>
              </div>
              <div className="col-span-2 rounded-xl bg-[#0A0E0C] p-3 border border-white/[0.06]">
                <div className="text-xs text-[#6E8277]">Remaining to Goal</div>
                <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#2EE58B]">
                  {todayLog.steps >= profile.targets.steps
                    ? 'Daily step goal completed'
                    : `${(profile.targets.steps - todayLog.steps).toLocaleString()} steps`}
                </div>
              </div>
            </div>
          </div>

          {/* Quick-Add Steps */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            {[500, 1000, 2500, 5000].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => onSetSteps(todayLog.steps + inc)}
                className="rounded-xl border border-white/[0.08] bg-[#17201C] py-2.5 px-1 font-mono text-xs font-semibold tabular-nums text-[#F1F5F3] transition-colors hover:border-[#2EE58B]/50 hover:text-[#2EE58B] whitespace-nowrap"
              >
                +{inc.toLocaleString()}
              </button>
            ))}
          </div>

          {/* Exact Total Steps Override */}
          <form onSubmit={handleCustomStepsSubmit} className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={customSteps}
              onChange={(e) => setCustomSteps(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="Sync total from Apple Health / Google Fit"
              className="min-w-0 flex-1 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#2EE58B] px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] whitespace-nowrap shrink-0"
            >
              Sync Steps
            </button>
          </form>
        </div>
      </div>

      {/* 7-Day Trend Charts */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-[#F1F5F3]">
            7-Day Hydration ({unit === 'imperial' ? 'oz' : 'ml'})
          </h3>
          <div className="mt-3 sm:mt-4 h-44 sm:h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="rgba(241,245,243,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#6E8277" fontSize={11} />
                <YAxis stroke="#6E8277" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111714',
                    border: '1px solid rgba(241,245,243,0.12)',
                    borderRadius: '10px',
                    color: '#F1F5F3',
                  }}
                />
                <Bar dataKey="water" fill="#38BDF8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-[#F1F5F3]">7-Day Steps</h3>
          <div className="mt-3 sm:mt-4 h-44 sm:h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="rgba(241,245,243,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#6E8277" fontSize={11} />
                <YAxis stroke="#6E8277" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111714',
                    border: '1px solid rgba(241,245,243,0.12)',
                    borderRadius: '10px',
                    color: '#F1F5F3',
                  }}
                />
                <Bar dataKey="steps" fill="#2EE58B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
