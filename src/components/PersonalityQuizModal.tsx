import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LogIn, Sparkles } from 'lucide-react';
import { matchCharactersFromQuiz } from '../data/characters';
import { UnitSystem, UserBiometrics, UserTargets } from '../types/app';
import {
  applySignedWeeklyRateLbs,
  calculateTargets,
  cmToFtIn,
  estimateTdee,
  formatWater,
  ftInToCm,
  getDefaultMacroPercentages,
  getSignedWeeklyRateLbs,
  kgToLbs,
  lbsToKg,
  MacroPercentages,
  sanitizeDecimalInput,
} from '../utils/nutrition';
import { CharacterAvatar } from './CharacterAvatar';
import { MacroSplitScale, WeightPaceScale } from './GoalScales';

interface PersonalityQuizProps {
  initialBio: UserBiometrics;
  initialUnit: UnitSystem;
  canCancel: boolean;
  onCancel?: () => void;
  isGuest?: boolean;
  signingIn?: boolean;
  authError?: string | null;
  onSignIn?: () => void;
  onComplete: (result: {
    biometrics: UserBiometrics;
    targets: UserTargets;
    unitSystem: UnitSystem;
    characterId: string;
  }) => Promise<void>;
}

const TOTAL_STEPS = 5;

function OptionCard({
  selected,
  title,
  description,
  onClick,
}: {
  selected: boolean;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start justify-between rounded-xl border p-4 text-left transition-colors ${
        selected
          ? 'border-[#2EE58B] bg-[#16241D]'
          : 'border-white/[0.08] bg-[#111714] hover:border-white/[0.2]'
      }`}
    >
      <div>
        <div className="text-sm font-semibold text-[#F1F5F3]">{title}</div>
        <div className="mt-0.5 text-xs text-[#9BB0A5]">{description}</div>
      </div>
      <div
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
          selected ? 'border-[#2EE58B] bg-[#2EE58B] text-[#07110C]' : 'border-white/[0.2]'
        }`}
      >
        {selected && <Check className="h-3.5 w-3.5" />}
      </div>
    </button>
  );
}

export const PersonalityQuizModal: React.FC<PersonalityQuizProps> = ({
  initialBio,
  initialUnit,
  canCancel,
  onCancel,
  isGuest = false,
  signingIn = false,
  authError = null,
  onSignIn,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(initialUnit);
  const [bio, setBio] = useState<UserBiometrics>({ ...initialBio });
  const [customMacros, setCustomMacros] = useState<MacroPercentages>(() =>
    getDefaultMacroPercentages(initialBio.dietStyle)
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Unit-friendly local string state so users can clear & retype numbers freely without snapping mid-keystroke
  const initFt = cmToFtIn(initialBio.heightCm);
  const [ageInput, setAgeInput] = useState(String(initialBio.age));
  const [heightFt, setHeightFt] = useState(String(initFt.feet));
  const [heightIn, setHeightIn] = useState(String(initFt.inches));
  const [heightCmInput, setHeightCmInput] = useState(String(Math.round(initialBio.heightCm)));
  const [weightInput, setWeightInput] = useState(
    initialUnit === 'imperial' ? String(kgToLbs(initialBio.weightKg)) : String(initialBio.weightKg)
  );
  const [targetWeightInput, setTargetWeightInput] = useState(
    initialUnit === 'imperial'
      ? String(kgToLbs(initialBio.targetWeightKg))
      : String(initialBio.targetWeightKg)
  );

  const parseNum = (raw: string, fallback: number): number => {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : fallback;
  };

  const syncedBio = useMemo<UserBiometrics>(() => {
    const parsedAge = parseNum(ageInput, initialBio.age || 25);
    const hCm =
      unitSystem === 'imperial'
        ? ftInToCm(parseNum(heightFt, 5), parseNum(heightIn, 0))
        : parseNum(heightCmInput, 175);
    const wKg =
      unitSystem === 'imperial'
        ? lbsToKg(parseNum(weightInput, 170))
        : parseNum(weightInput, 77);
    const twKg =
      unitSystem === 'imperial'
        ? lbsToKg(parseNum(targetWeightInput, 155))
        : parseNum(targetWeightInput, 70);
    return {
      ...bio,
      age: Math.max(13, Math.min(110, Math.round(parsedAge))),
      heightCm: Math.max(110, Math.min(240, hCm)),
      weightKg: Math.max(30, Math.min(350, wKg)),
      targetWeightKg: Math.max(30, Math.min(350, twKg)),
    };
  }, [bio, initialBio.age, ageInput, unitSystem, heightFt, heightIn, heightCmInput, weightInput, targetWeightInput]);

  const tdee = useMemo(() => estimateTdee(syncedBio), [syncedBio]);
  const targets = useMemo(() => calculateTargets(syncedBio, customMacros), [syncedBio, customMacros]);
  const signedRateLbs = useMemo(() => getSignedWeeklyRateLbs(syncedBio), [syncedBio]);
  const topMatches = useMemo(() => matchCharactersFromQuiz(syncedBio), [syncedBio]);
  const [selectedCharId, setSelectedCharId] = useState<string>(topMatches[0]?.id || 'sproutling');

  const handleSwitchUnit = (next: UnitSystem) => {
    if (next === unitSystem) return;
    const currentBio = syncedBio;
    if (next === 'imperial') {
      const fi = cmToFtIn(currentBio.heightCm);
      setHeightFt(String(fi.feet));
      setHeightIn(String(fi.inches));
      setWeightInput(String(kgToLbs(currentBio.weightKg)));
      setTargetWeightInput(String(kgToLbs(currentBio.targetWeightKg)));
    } else {
      setHeightCmInput(String(Math.round(currentBio.heightCm)));
      setWeightInput(String(Math.round(currentBio.weightKg * 10) / 10));
      setTargetWeightInput(String(Math.round(currentBio.targetWeightKg * 10) / 10));
    }
    setUnitSystem(next);
  };

  const handleNext = () => {
    setSaveError(null);
    if (step === TOTAL_STEPS - 2) {
      const stillValid = topMatches.some((c) => c.id === selectedCharId);
      if (!stillValid) {
        setSelectedCharId(topMatches[0]?.id || 'sproutling');
      }
    }
    setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
  };

  const handleFinish = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await onComplete({
        biometrics: syncedBio,
        targets,
        unitSystem,
        characterId: selectedCharId || topMatches[0]?.id || 'sproutling',
      });
    } catch (err: any) {
      setSaveError(err?.message || 'Could not save your plan right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#060908]/90 p-0 sm:items-center sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[94dvh] sm:max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-white/[0.1] border-b-0 sm:border-b bg-[#0F1512]">
        {/* Top Progress Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <div className="text-xs font-medium text-[#2EE58B]">
              Step {step + 1} of {TOTAL_STEPS} · Weight Loss Personality Assessment
            </div>
            <h2 className="mt-0.5 text-base sm:text-lg font-semibold text-[#F1F5F3]">
              {step === 0 && 'What is your primary mission?'}
              {step === 1 && 'Nutrition style & biggest challenge'}
              {step === 2 && 'Daily rhythm & accountability'}
              {step === 3 && 'Your biometrics & pace'}
              {step === 4 && 'Your personalized plan & character match'}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isGuest && onSignIn && (
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="flex items-center gap-1.5 rounded-lg border border-[#2EE58B]/40 bg-[#2EE58B]/10 px-2.5 py-1.5 text-xs font-medium text-[#2EE58B] hover:bg-[#2EE58B]/20 disabled:opacity-50 whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                {signingIn ? 'Connecting…' : 'Log In'}
              </button>
            )}
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg px-3 py-1.5 text-xs text-[#9BB0A5] hover:bg-white/[0.06] hover:text-[#F1F5F3]"
              >
                Close
              </button>
            )}
          </div>
        </div>

        {/* Thin progress bar */}
        <div className="h-1 w-full bg-[#0A0E0C]">
          <div
            className="h-full bg-[#2EE58B] transition-all duration-300"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        {authError && (
          <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 sm:mx-6">
            <span className="min-w-0 flex-1">{authError}</span>
            {onSignIn && (
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="shrink-0 rounded-md bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
              >
                {signingIn ? 'Connecting…' : 'Retry Sign In'}
              </button>
            )}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4 sm:space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">Primary Goal</label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    ['fat_loss', 'Fat Loss', 'Steady, sustainable calorie deficit while keeping energy high.'],
                    ['recomp', 'Body Recomposition', 'Trim body fat while building or preserving lean muscle.'],
                    ['muscle_gain', 'Lean Muscle Gain', 'Controlled surplus with high protein for steady strength.'],
                    ['athletic', 'Athletic Performance', 'Fuel workouts, recovery, steps, and hydration.'],
                    ['maintenance', 'Mindful Maintenance', 'Build effortless tracking habits and stay balanced.'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.primaryGoal === id}
                      title={title}
                      description={desc}
                      onClick={() =>
                        setBio((b) => {
                          if (id === 'fat_loss') {
                            return applySignedWeeklyRateLbs(
                              b,
                              getSignedWeeklyRateLbs(b) < 0 ? getSignedWeeklyRateLbs(b) : -1
                            );
                          }
                          if (id === 'muscle_gain') {
                            return applySignedWeeklyRateLbs(
                              b,
                              getSignedWeeklyRateLbs(b) > 0 ? getSignedWeeklyRateLbs(b) : 0.5
                            );
                          }
                          if (id === 'maintenance' || id === 'athletic') {
                            return { ...b, primaryGoal: id, paceKgPerWeek: 0 };
                          }
                          return { ...b, primaryGoal: id, paceKgPerWeek: 0.11 };
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">Current Activity Level</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    ['sedentary', 'Desk / Light Walking', 'Mostly seated, under 5,000 steps/day'],
                    ['light', 'Lightly Active', '1–2 workouts/week or light walking'],
                    ['moderate', 'Moderately Active', '3–5 workouts/week, 8–10k steps'],
                    ['very_active', 'Very Active', 'Daily training or physical job'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.activityLevel === id}
                      title={title}
                      description={desc}
                      onClick={() => setBio((b) => ({ ...b, activityLevel: id }))}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">Preferred Eating Approach</label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    ['balanced', 'Balanced Whole Foods', 'Even mix of protein, carbs, fats, and high fiber.'],
                    ['high_protein', 'High-Protein Focus', '35% protein split for fullness and muscle retention.'],
                    ['low_carb', 'Lower Carb', 'Higher healthy fats and protein, fewer refined carbs.'],
                    ['plant_forward', 'Plant-Forward', 'Vegetables, legumes, grains, and micronutrient density.'],
                    ['flexible', 'Flexible / IIFYM', 'Fit favorite foods into daily calorie & macro goals.'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.dietStyle === id}
                      title={title}
                      description={desc}
                      onClick={() => {
                        setBio((b) => ({ ...b, dietStyle: id }));
                        setCustomMacros(getDefaultMacroPercentages(id));
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">Your #1 Obstacle Right Now</label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    ['cravings', 'Late-Night Cravings', 'Snacking hard after dinner or during stress.'],
                    ['consistency', 'Staying Consistent', 'Strong weekdays followed by unfocused weekends.'],
                    ['portions', 'Portion Sizes', 'Underestimating oils, sauces, and restaurant plates.'],
                    ['hydration', 'Forgetting Water', 'Running on coffee instead of steady hydration.'],
                    ['schedule', 'Busy Schedule', 'Skipping meals then grabbing fast takeout.'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.mainObstacle === id}
                      title={title}
                      description={desc}
                      onClick={() => setBio((b) => ({ ...b, mainObstacle: id }))}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">Preferred Meal Rhythm</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    ['three_meals', '3 Classic Meals', 'Breakfast, lunch, dinner + small snack'],
                    ['intermittent', 'Later First Meal', 'Two larger meals in a shorter window'],
                    ['grazing', '4–5 Mini Meals', 'Frequent smaller protein-rich plates'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.mealTiming === id}
                      title={title}
                      description={desc}
                      onClick={() => setBio((b) => ({ ...b, mealTiming: id }))}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">Daily Stress & Sleep Quality</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    ['low', 'Rested & Calm', '7–8+ hrs sleep, low stress'],
                    ['moderate', 'Mixed Weeks', 'Occasional late nights'],
                    ['high', 'High Stress', 'Busy mind, short sleep'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.stressLevel === id}
                      title={title}
                      description={desc}
                      onClick={() => setBio((b) => ({ ...b, stressLevel: id }))}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-medium text-[#9BB0A5]">What Motivates You Most?</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    ['rpg_rewards', 'Coins, Outfits & Level-Ups', 'Visual progress and seasonal shop rewards.'],
                    ['data_precision', 'Macro & Micro Precision', 'Hitting exact nutrition bars and trends.'],
                  ].map(([id, title, desc]) => (
                    <OptionCard
                      key={id}
                      selected={bio.accountability === id}
                      title={title}
                      description={desc}
                      onClick={() => setBio((b) => ({ ...b, accountability: id }))}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#9BB0A5]">Measurement System</span>
                <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#0A0E0C] p-1">
                  <button
                    type="button"
                    onClick={() => handleSwitchUnit('imperial')}
                    className={`rounded-md px-2.5 sm:px-3 py-1 text-xs font-medium whitespace-nowrap ${
                      unitSystem === 'imperial'
                        ? 'bg-[#2EE58B] text-[#07110C]'
                        : 'text-[#9BB0A5]'
                    }`}
                  >
                    Imperial (lbs / oz)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchUnit('metric')}
                    className={`rounded-md px-2.5 sm:px-3 py-1 text-xs font-medium whitespace-nowrap ${
                      unitSystem === 'metric'
                        ? 'bg-[#2EE58B] text-[#07110C]'
                        : 'text-[#9BB0A5]'
                    }`}
                  >
                    Metric (kg / ml)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Age</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={ageInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
                      setAgeInput(val);
                    }}
                    onBlur={() => {
                      const n = parseNum(ageInput, 25);
                      setAgeInput(String(Math.max(13, Math.min(110, Math.round(n)))));
                    }}
                    placeholder="25"
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">Biological Sex (for BMR)</label>
                  <select
                    value={bio.sex}
                    onChange={(e) =>
                      setBio((b) => ({ ...b, sex: e.target.value as 'male' | 'female' | 'other' }))
                    }
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 text-sm text-[#F1F5F3]"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other / Neutral</option>
                  </select>
                </div>

                {unitSystem === 'imperial' ? (
                  <div>
                    <label className="mb-1 block text-xs text-[#9BB0A5]">Height (ft / in)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={heightFt}
                        onChange={(e) => setHeightFt(e.target.value.replace(/[^0-9]/g, '').slice(0, 1))}
                        placeholder="ft"
                        className="w-1/2 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={heightIn}
                        onChange={(e) => setHeightIn(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
                        onBlur={() => {
                          if (heightIn.trim() === '') return;
                          const n = Math.max(0, Math.min(11, parseInt(heightIn, 10) || 0));
                          setHeightIn(String(n));
                        }}
                        placeholder="in"
                        className="w-1/2 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs text-[#9BB0A5]">Height (cm)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={heightCmInput}
                      onChange={(e) => setHeightCmInput(sanitizeDecimalInput(e.target.value, 5))}
                      className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">
                    Current Weight ({unitSystem === 'imperial' ? 'lbs' : 'kg'})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={weightInput}
                    onChange={(e) => setWeightInput(sanitizeDecimalInput(e.target.value, 6))}
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#9BB0A5]">
                    Target Weight ({unitSystem === 'imperial' ? 'lbs' : 'kg'})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(sanitizeDecimalInput(e.target.value, 6))}
                    className="w-full rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3]"
                  />
                </div>

                <div className="col-span-2">
                  <WeightPaceScale
                    compact
                    rateLbs={signedRateLbs}
                    onChangeRateLbs={(r) => setBio((b) => applySignedWeeklyRateLbs(b, r))}
                    unitSystem={unitSystem}
                    tdee={tdee}
                    resultingCalories={targets.calories}
                    currentWeightKg={syncedBio.weightKg}
                    targetWeightKg={syncedBio.targetWeightKg}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              {/* Computed Targets Summary */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#111714] p-4 sm:grid-cols-4">
                <div>
                  <div className="text-xs text-[#6E8277]">Daily Calories</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#2EE58B]">
                    {targets.calories.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E8277]">Protein</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#F1F5F3]">
                    {targets.proteinG}g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E8277]">Carbs / Fat</div>
                  <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F1F5F3]">
                    {targets.carbsG}g / {targets.fatG}g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6E8277]">Water / Steps</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F5A623]">
                    {formatWater(targets.waterMl, unitSystem)} · {(targets.steps / 1000).toFixed(1)}k
                  </div>
                </div>
              </div>

              {/* Interactive Macro Percentage Split Scale */}
              <MacroSplitScale
                compact
                macros={customMacros}
                calories={targets.calories}
                onChangeMacros={setCustomMacros}
              />

              {/* Top 3 Character Matches */}
              <div>
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#F1F5F3]">
                  <Sparkles className="h-4 w-4 text-[#F5A623]" />
                  Choose Your Matched Companion (from 35 Characters)
                </div>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {topMatches.map((c, idx) => {
                    const active = selectedCharId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCharId(c.id)}
                        className={`flex flex-col items-center rounded-xl border p-2.5 sm:p-4 text-center transition-colors ${
                          active
                            ? 'border-[#2EE58B] bg-[#16241D]'
                            : 'border-white/[0.08] bg-[#111714] hover:border-white/[0.2]'
                        }`}
                      >
                        <div className="text-[10px] sm:text-[11px] font-medium text-[#F5A623]">
                          {idx === 0 ? 'Top Match' : `Match #${idx + 1}`}
                        </div>
                        <CharacterAvatar
                          characterId={c.id}
                          level={1}
                          size={96}
                          className="!h-[68px] !w-[68px] sm:!h-[96px] sm:!w-[96px]"
                        />
                        <div className="mt-1 text-xs sm:text-sm font-semibold text-[#F1F5F3] truncate w-full">{c.name}</div>
                        <div className="text-[10px] sm:text-xs text-[#6E8277] truncate w-full">{c.classLabel}</div>
                        <div className="mt-1.5 sm:mt-2 text-[10px] sm:text-[11px] text-[#2EE58B] line-clamp-2">{c.perkLabel}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-[#6E8277]">
                  All 35 characters are unlocked right away in your Profile, and each one evolves every 5 levels up to Level 50.
                </p>
              </div>
            </div>
          )}
        </div>

        {saveError && (
          <div className="mx-4 mb-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 sm:mx-6">
            {saveError}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-white/[0.08] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm text-[#9BB0A5] hover:bg-white/[0.06] hover:text-[#F1F5F3] disabled:opacity-30"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-1.5 rounded-lg bg-[#2EE58B] px-5 py-2 text-sm font-semibold text-[#07110C] hover:bg-[#25CC7A]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="flex items-center gap-1.5 rounded-lg bg-[#2EE58B] px-5 py-2 text-sm font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50"
            >
              {saving ? 'Saving Plan...' : 'Save Plan & Start'}
              <Check className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
