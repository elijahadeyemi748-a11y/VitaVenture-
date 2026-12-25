import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Coins,
  Compass,
  LogIn,
  LogOut,
  RotateCcw,
  Scale,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ACCESSORIES,
  getAccessoryById,
  getHolidayAvailabilityLabel,
  HOLIDAY_COLLECTIONS,
  isAccessoryAvailableForPurchase,
  isHolidayActive,
} from '../data/accessories';
import { ACHIEVEMENTS } from '../data/achievements';
import { CHARACTER_CLASSES, CHARACTERS, getCharacterById } from '../data/characters';
import {
  AccessoryItem,
  AccessorySlot,
  CharacterClassId,
  DailyLog,
  EquippedAccessories,
  UnitSystem,
  UserBiometrics,
  UserProfile,
  UserTargets,
  WeightEntry,
} from '../types/app';
import {
  EVOLUTION_MILESTONES,
  formatHeight,
  formatWater,
  formatWeight,
  getCharacterXp,
  getEvolutionTier,
  getMacroPercentagesFromTargets,
  kgToLbs,
  lbsToKg,
  MAX_CHARACTER_LEVEL,
  sanitizeDecimalInput,
  xpProgressInLevel,
} from '../utils/nutrition';
import { AccessoryIcon, CharacterAvatar } from './CharacterAvatar';
import { AdaptiveCoachCard } from './AdaptiveCoachCard';
import { GoalScalesEditor } from './GoalScales';
import { computeAdaptiveExpenditure } from '../utils/adaptiveExpenditure';

interface ProfilePageProps {
  profile: UserProfile;
  todayLog: DailyLog;
  recentLogs?: DailyLog[];
  weightEntries: WeightEntry[];
  onSwitchCharacter: (characterId: string) => Promise<void>;
  onEquipSlot: (slot: AccessorySlot, itemId: string) => Promise<void>;
  onBuyItems: (items: AccessoryItem[], equipAfter: boolean) => Promise<void>;
  onLogWeight: (weightKg: number, note: string) => Promise<void>;
  onChangeUnitSystem: (unit: UnitSystem) => Promise<void>;
  onUpdateGoals: (biometrics: UserBiometrics, targets: UserTargets) => Promise<void>;
  onRetakeQuiz: () => void;
  isGuest?: boolean;
  signingIn?: boolean;
  authError?: string | null;
  onSignIn?: () => void;
  onExitSession?: () => void;
}

const SLOT_ORDER: AccessorySlot[] = ['head', 'face', 'neck', 'prop', 'aura'];
const SLOT_NAMES: Record<AccessorySlot, string> = {
  head: 'Headgear',
  face: 'Eyewear',
  neck: 'Neck & Cape',
  prop: 'Props',
  aura: 'Auras',
};

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  todayLog,
  recentLogs = [],
  weightEntries,
  onSwitchCharacter,
  onEquipSlot,
  onBuyItems,
  onLogWeight,
  onChangeUnitSystem,
  onUpdateGoals,
  onRetakeQuiz,
  isGuest = false,
  signingIn = false,
  authError = null,
  onSignIn,
  onExitSession,
}) => {
  const [activeTab, setActiveTab] = useState<'dressing' | 'goals' | 'roster' | 'achievements' | 'stats'>('dressing');
  const [previewEquipped, setPreviewEquipped] = useState<EquippedAccessories>({ ...profile.equipped });
  const [classFilter, setClassFilter] = useState<'all' | CharacterClassId>('all');
  const [dressingSlot, setDressingSlot] = useState<AccessorySlot>('head');
  const [weightInput, setWeightInput] = useState<string>(
    profile.unitSystem === 'imperial'
      ? String(kgToLbs(profile.biometrics.weightKg))
      : String(profile.biometrics.weightKg)
  );
  const [weightNote, setWeightNote] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setPreviewEquipped({ ...profile.equipped });
  }, [profile.equipped]);

  useEffect(() => {
    setWeightInput(
      profile.unitSystem === 'imperial'
        ? String(kgToLbs(profile.biometrics.weightKg))
        : String(Math.round(profile.biometrics.weightKg * 10) / 10)
    );
  }, [profile.unitSystem, profile.biometrics.weightKg]);

  const char = getCharacterById(profile.characterId);
  const xpInfo = xpProgressInLevel(getCharacterXp(profile));

  const unownedPreviewItems = useMemo(() => {
    return Object.values(previewEquipped)
      .filter((id) => Boolean(id) && !profile.ownedAccessoryIds.includes(id))
      .map((id) => getAccessoryById(id))
      .filter((x): x is AccessoryItem => Boolean(x));
  }, [previewEquipped, profile.ownedAccessoryIds]);

  const purchasablePreviewItems = useMemo(
    () => unownedPreviewItems.filter((item) => isAccessoryAvailableForPurchase(item)),
    [unownedPreviewItems]
  );

  const unownedCost = purchasablePreviewItems.reduce((s, x) => s + x.price, 0);

  const slotAccessories = useMemo(
    () => ACCESSORIES.filter((a) => a.slot === dressingSlot),
    [dressingSlot]
  );

  const filteredRoster = useMemo(() => {
    if (classFilter === 'all') return CHARACTERS;
    return CHARACTERS.filter((c) => c.classId === classFilter);
  }, [classFilter]);

  const adaptiveEstimate = useMemo(
    () =>
      computeAdaptiveExpenditure(
        profile.biometrics,
        profile.targets,
        recentLogs.length > 0 ? recentLogs : [todayLog],
        weightEntries
      ),
    [profile.biometrics, profile.targets, recentLogs, todayLog, weightEntries]
  );

  const chartData = useMemo(() => {
    const convert = (kg: number) =>
      profile.unitSystem === 'imperial'
        ? kgToLbs(kg)
        : Math.round(kg * 10) / 10;
    if (adaptiveEstimate.weighInCount >= 2) {
      return adaptiveEstimate.series
        .filter((p) => p.rawWeightKg !== null || adaptiveEstimate.weighInCount >= 2)
        .map((p) => ({
          date: p.label,
          weight: p.rawWeightKg !== null ? convert(p.rawWeightKg) : undefined,
          trend: convert(p.trendWeightKg),
        }));
    }
    return weightEntries.map((e) => ({
      date: e.date.slice(5),
      weight: convert(e.weightKg),
      trend: convert(e.weightKg),
    }));
  }, [adaptiveEstimate.series, adaptiveEstimate.weighInCount, weightEntries, profile.unitSystem]);

  const handleTryAccessory = async (item: AccessoryItem) => {
    setMessage(null);
    const owned = profile.ownedAccessoryIds.includes(item.id);
    const isSame = previewEquipped[item.slot] === item.id;
    const nextVal = isSame ? '' : item.id;
    setPreviewEquipped((prev) => ({ ...prev, [item.slot]: nextVal }));
    if (owned) {
      try {
        await onEquipSlot(item.slot, nextVal);
      } catch (err: any) {
        setMessage(err?.message || 'Could not update equipped item.');
      }
    }
  };

  const handleBuyPreview = async () => {
    if (purchasablePreviewItems.length === 0) {
      setMessage('Previewed items are off-season right now and return during their holiday.');
      return;
    }
    if (profile.coins < unownedCost) {
      setMessage(`You need ${unownedCost - profile.coins} more coins for the previewed items.`);
      return;
    }
    try {
      await onBuyItems(purchasablePreviewItems, true);
      setMessage(`Unlocked and equipped ${purchasablePreviewItems.length} item(s).`);
    } catch (err: any) {
      setMessage(err?.message || 'Could not complete purchase right now.');
    }
  };

  const handleAddWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(weightInput);
    if (!Number.isFinite(num) || num <= 0) return;
    const weightKg = profile.unitSystem === 'imperial' ? lbsToKg(num) : num;
    if (weightKg < 25 || weightKg > 400) {
      setMessage('Please enter a valid body weight.');
      return;
    }
    setSavingWeight(true);
    try {
      await onLogWeight(weightKg, weightNote.trim());
      setWeightNote('');
      setMessage(`Logged ${formatWeight(weightKg, profile.unitSystem)}.`);
    } catch (err: any) {
      setMessage(err?.message || 'Could not save weight entry right now.');
    } finally {
      setSavingWeight(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {isGuest && onSignIn ? (
        <div className="space-y-2.5 rounded-2xl border border-[#2EE58B]/30 bg-[#121F19] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F1F5F3]">
                Using Local Mode on This Device
              </div>
              <p className="mt-0.5 text-xs text-[#9BB0A5]">
                Log in with Google anytime to back up and sync your meals, goals, companion level, and coins.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2EE58B] px-4 py-2.5 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50 whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" />
                {signingIn ? 'Connecting…' : 'Log In with Google'}
              </button>
              {onExitSession && (
                <button
                  type="button"
                  onClick={onExitSession}
                  className="rounded-xl border border-white/[0.12] bg-[#111714] px-3.5 py-2.5 text-xs font-medium text-[#9BB0A5] hover:bg-[#17201C] hover:text-[#F1F5F3] whitespace-nowrap"
                >
                  Login Screen
                </button>
              )}
            </div>
          </div>
          {authError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {authError}
            </div>
          )}
        </div>
      ) : (
        onExitSession && (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/[0.08] bg-[#111714] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F3]">
                <span className="h-2 w-2 rounded-full bg-[#2EE58B]" />
                Synced with Google
              </div>
              <p className="mt-0.5 truncate text-xs text-[#9BB0A5]">
                {profile.email || profile.displayName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onSignIn && (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onSignIn}
                  className="rounded-lg border border-white/[0.12] bg-[#17201C] px-3 py-1.5 text-xs font-medium text-[#F1F5F3] hover:bg-[#1E2A25] disabled:opacity-50 whitespace-nowrap"
                >
                  {signingIn ? 'Switching…' : 'Switch Account'}
                </button>
              )}
              <button
                type="button"
                onClick={onExitSession}
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#17201C] px-3 py-1.5 text-xs font-medium text-[#9BB0A5] hover:bg-[#1E2A25] hover:text-[#F1F5F3] whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        )
      )}

      {/* Top Showcase Hero */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-4 flex flex-col items-center gap-2">
          <CharacterAvatar
            characterId={profile.characterId}
            level={xpInfo.level}
            equipped={activeTab === 'dressing' ? previewEquipped : profile.equipped}
            size={230}
            showBackdrop
            className="!h-[168px] !w-[168px] sm:!h-[230px] sm:!w-[230px]"
          />
        </div>
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[#2EE58B]">
                {char.classLabel} · {xpInfo.tierLabel} Tier
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F5F3]">
                {profile.displayName}
              </h1>
              <p className="mt-0.5 text-sm text-[#9BB0A5]">
                Companion: {char.name} ({char.title}) · {char.perkLabel}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center rounded-lg bg-[#0A0E0C] p-1 border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onChangeUnitSystem('imperial')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    profile.unitSystem === 'imperial'
                      ? 'bg-[#2EE58B] text-[#07110C]'
                      : 'text-[#9BB0A5] hover:text-[#F1F5F3]'
                  }`}
                >
                  Imperial (oz / lbs)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeUnitSystem('metric')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    profile.unitSystem === 'metric'
                      ? 'bg-[#2EE58B] text-[#07110C]'
                      : 'text-[#9BB0A5] hover:text-[#F1F5F3]'
                  }`}
                >
                  Metric (ml / kg)
                </button>
              </div>
              <button
                type="button"
                onClick={onRetakeQuiz}
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#17201C] px-3 py-1.5 text-xs font-medium text-[#F1F5F3] hover:bg-[#1E2A25] whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5" />
                Retake Quiz
              </button>
              {!isGuest && onExitSession && (
                <button
                  type="button"
                  onClick={onExitSession}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#17201C] px-3 py-1.5 text-xs font-medium text-[#9BB0A5] hover:bg-[#1E2A25] hover:text-[#F1F5F3] whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              )}
            </div>
          </div>

          {/* Individual Character Level 50 XP Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[#F1F5F3]">
                {char.name} · Level {xpInfo.level} / {MAX_CHARACTER_LEVEL}
              </span>
              <span className="font-mono tabular-nums text-[#9BB0A5]">
                {xpInfo.isMaxLevel
                  ? 'Max Level · Legend Form'
                  : `${xpInfo.currentLevelXp.toLocaleString()} / ${xpInfo.nextLevelXp.toLocaleString()} XP · Next form Lvl ${xpInfo.nextMilestoneLevel}`}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0A0E0C]">
              <div
                className="h-full rounded-full bg-[#2EE58B] transition-all duration-300"
                style={{ width: `${xpInfo.percent}%` }}
              />
            </div>

            {/* Read-only Evolution Milestone Strip (every 5 levels up to 50) */}
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#6E8277]">
                <span>Evolution Forms (unlock every 5 levels)</span>
                <span className="text-[#9BB0A5]">{xpInfo.tierLabel}</span>
              </div>
              <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1 pb-0.5">
                {EVOLUTION_MILESTONES.map((ms) => {
                  const unlockedForm = xpInfo.level >= ms;
                  return (
                    <span
                      key={ms}
                      title={`${getEvolutionTier(ms).tierLabel} (Level ${ms})${unlockedForm ? ' — Unlocked' : ' — Locked'}`}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 font-mono text-[11px] font-medium ${
                        unlockedForm
                          ? 'bg-[#2EE58B]/15 text-[#2EE58B] border border-[#2EE58B]/30'
                          : 'bg-[#0A0E0C] text-[#6E8277] border border-white/[0.06]'
                      }`}
                    >
                      {ms === 1 ? 'L1' : `L${ms}`}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact Profile Metrics */}
          <div className="grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-4 sm:grid-cols-4">
            <div>
              <div className="text-xs text-[#6E8277]">Coin Balance</div>
              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-lg font-semibold tabular-nums text-[#F5A623]">
                <Coins className="h-4 w-4" />
                {profile.coins.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E8277]">Current Streak</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F1F5F3]">
                {profile.streakDays} days
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E8277]">Achievements</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#F1F5F3]">
                {profile.unlockedAchievementIds.length} / {ACHIEVEMENTS.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E8277]">Goal Weight</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#2EE58B]">
                {formatWeight(profile.biometrics.targetWeightKg, profile.unitSystem)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 border-b border-white/[0.08] pb-3 -mx-3 px-3 sm:mx-0 sm:px-0">
        {[
          { id: 'dressing', label: 'Try-On Dressing Room' },
          { id: 'goals', label: 'Goals & Macros' },
          { id: 'roster', label: 'All 35 Characters' },
          { id: 'achievements', label: 'Achievements' },
          { id: 'stats', label: 'Stats & Weight Trend' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id as typeof activeTab);
              setMessage(null);
            }}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[#2EE58B] text-[#07110C]'
                : 'text-[#9BB0A5] hover:bg-[#111714] hover:text-[#F1F5F3]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="rounded-lg border border-[#2EE58B]/30 bg-[#2EE58B]/10 px-4 py-2.5 text-xs text-[#2EE58B]">
          {message}
        </div>
      )}

      {/* TAB 1: Dressing Room */}
      {activeTab === 'dressing' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1 rounded-lg bg-[#111714] p-1 border border-white/[0.06]">
              {SLOT_ORDER.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDressingSlot(s)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    dressingSlot === s
                      ? 'bg-[#1E2B25] text-[#F1F5F3]'
                      : 'text-[#6E8277] hover:text-[#F1F5F3]'
                  }`}
                >
                  {SLOT_NAMES[s]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewEquipped({ ...profile.equipped })}
                className="flex items-center gap-1 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-[#9BB0A5] hover:text-[#F1F5F3]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Preview
              </button>
              {purchasablePreviewItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleBuyPreview}
                  className="flex items-center gap-1.5 rounded-lg bg-[#F5A623] px-3.5 py-1.5 text-xs font-semibold text-[#170F02] hover:bg-[#E0951A]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Buy Preview ({unownedCost} c)
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {slotAccessories.map((item) => {
              const owned = profile.ownedAccessoryIds.includes(item.id);
              const active = previewEquipped[item.slot] === item.id;
              const inSeason = isAccessoryAvailableForPurchase(item);
              const liveHoliday = item.holiday !== 'everyday' && isHolidayActive(item.holiday);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTryAccessory(item)}
                  className={`flex flex-col items-start rounded-xl border p-3 sm:p-4 text-left transition-colors ${
                    active
                      ? 'border-[#2EE58B] bg-[#16221C]'
                      : 'border-white/[0.08] bg-[#111714] hover:border-white/[0.18]'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A0E0C]"
                      style={{ boxShadow: `inset 0 0 18px ${item.primaryColor}24` }}
                    >
                      <AccessoryIcon accessoryId={item.id} slot={item.slot} size={32} />
                    </div>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        owned
                          ? 'text-[#2EE58B]'
                          : inSeason
                          ? 'text-[#F5A623]'
                          : 'text-[#6E8277]'
                      }`}
                    >
                      {owned
                        ? active
                          ? 'Equipped'
                          : 'Owned'
                        : inSeason
                        ? `${item.price} c`
                        : 'Seasonal'}
                    </span>
                  </div>
                  <div className="mt-2.5 sm:mt-3 line-clamp-1 text-xs sm:text-sm font-semibold text-[#F1F5F3] w-full">{item.name}</div>
                  <div
                    className="mt-0.5 text-[11px] sm:text-xs line-clamp-1 w-full"
                    style={{
                      color: liveHoliday ? HOLIDAY_COLLECTIONS[item.holiday].accent : '#6E8277',
                    }}
                  >
                    {HOLIDAY_COLLECTIONS[item.holiday].label}
                    {item.holiday !== 'everyday'
                      ? ` · ${getHolidayAvailabilityLabel(item.holiday)}`
                      : ''}
                  </div>
                  <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-[#9BB0A5]">
                    {owned
                      ? active
                        ? 'Tap to unequip'
                        : 'Tap to wear'
                      : active
                      ? 'Previewing'
                      : inSeason
                      ? 'Tap to test'
                      : 'Tap to preview'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: Goals & Macro Scales + Adaptive Expenditure Engine */}
      {activeTab === 'goals' && (
        <div className="space-y-4 sm:space-y-5">
          <AdaptiveCoachCard
            estimate={adaptiveEstimate}
            biometrics={profile.biometrics}
            currentTargets={profile.targets}
            unitSystem={profile.unitSystem}
            onApplyTargets={onUpdateGoals}
          />
          <div className="rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-6">
            <GoalScalesEditor
              title="Weight Pace & Macro Split Scales"
              biometrics={profile.biometrics}
              targets={profile.targets}
              unitSystem={profile.unitSystem}
              adaptiveTdee={adaptiveEstimate.adaptiveTdee}
              adaptiveConfidencePct={adaptiveEstimate.confidencePct}
              adaptiveState={adaptiveEstimate.state}
              onSave={onUpdateGoals}
            />
          </div>
        </div>
      )}

      {/* TAB 2: All 35 Characters */}
      {activeTab === 'roster' && (
        <div className="space-y-4">
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 -mx-3 px-3 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => setClassFilter('all')}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                classFilter === 'all'
                  ? 'bg-[#2EE58B] text-[#07110C]'
                  : 'bg-[#111714] text-[#9BB0A5] hover:text-[#F1F5F3]'
              }`}
            >
              All 35
            </button>
            {(Object.keys(CHARACTER_CLASSES) as CharacterClassId[]).map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => setClassFilter(cid)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  classFilter === cid
                    ? 'bg-[#2EE58B] text-[#07110C]'
                    : 'bg-[#111714] text-[#9BB0A5] hover:text-[#F1F5F3]'
                }`}
              >
                {CHARACTER_CLASSES[cid].label} (7)
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {filteredRoster.map((c) => {
              const selected = c.id === profile.characterId;
              const cInfo = xpProgressInLevel(getCharacterXp(profile, c.id));
              return (
                <div
                  key={c.id}
                  className={`flex flex-col justify-between rounded-xl border p-3 sm:p-4 transition-colors ${
                    selected
                      ? 'border-[#2EE58B] bg-[#14201A]'
                      : 'border-white/[0.08] bg-[#111714]'
                  }`}
                >
                  <div className="flex flex-col items-center text-center">
                    <CharacterAvatar
                      characterId={c.id}
                      level={cInfo.level}
                      equipped={selected ? profile.equipped : {}}
                      size={112}
                      className="!h-[88px] !w-[88px] sm:!h-[112px] sm:!w-[112px]"
                    />
                    <h3 className="mt-2 text-xs sm:text-sm font-semibold text-[#F1F5F3] truncate w-full">{c.name}</h3>
                    <p className="text-[11px] sm:text-xs text-[#6E8277] truncate w-full">
                      {c.title} · {c.classLabel}
                    </p>
                    <div className="mt-2 w-full space-y-1">
                      <div className="flex items-center justify-between font-mono text-[10px] sm:text-[11px] tabular-nums text-[#9BB0A5]">
                        <span>Lvl {cInfo.level}/{MAX_CHARACTER_LEVEL}</span>
                        <span className="text-[#F5A623] truncate ml-1">{cInfo.tierLabel}</span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#0A0E0C]">
                        <div
                          className="h-full rounded-full bg-[#2EE58B]"
                          style={{ width: `${cInfo.percent}%` }}
                        />
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] sm:text-xs text-[#2EE58B] line-clamp-2 sm:line-clamp-none">{c.perkLabel}</p>
                    <p className="mt-1 hidden sm:block text-xs leading-relaxed text-[#9BB0A5]">{c.lore}</p>
                  </div>
                  <div className="mt-3 sm:mt-4">
                    {selected ? (
                      <div className="flex items-center justify-center gap-1 rounded-lg border border-[#2EE58B]/30 bg-[#2EE58B]/10 py-2 text-[11px] sm:text-xs font-medium text-[#2EE58B]">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        Active
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSwitchCharacter(c.id)}
                        className="w-full rounded-lg bg-[#17201C] py-2 text-xs font-medium text-[#F1F5F3] hover:bg-[#2EE58B] hover:text-[#07110C] transition-colors"
                      >
                        Select Companion
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Achievements */}
      {activeTab === 'achievements' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((ach) => {
            const state = ach.check(profile, todayLog);
            const isUnlocked = profile.unlockedAchievementIds.includes(ach.id) || state.unlocked;
            const pct = Math.min(100, Math.round((state.progress / Math.max(1, state.target)) * 100));
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-3.5 sm:p-4 ${
                  isUnlocked
                    ? 'border-[#F5A623]/40 bg-[#171611]'
                    : 'border-white/[0.08] bg-[#111714]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {isUnlocked ? (
                      <Trophy className="h-5 w-5 text-[#F5A623] shrink-0" />
                    ) : (
                      <Award className="h-5 w-5 text-[#6E8277] shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-[#F1F5F3]">{ach.title}</div>
                      <div className="text-xs text-[#6E8277]">{ach.category}</div>
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#F5A623] shrink-0">
                    +{ach.coinReward}c
                  </span>
                </div>
                <p className="mt-2.5 text-xs text-[#9BB0A5]">{ach.description}</p>
                <div className="mt-3 space-y-1">
                  <div className="flex justify-between font-mono text-[11px] tabular-nums text-[#6E8277]">
                    <span>{isUnlocked ? 'Unlocked' : 'Progress'}</span>
                    <span>
                      {Math.min(state.progress, state.target).toLocaleString()} / {state.target.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0A0E0C]">
                    <div
                      className={`h-full rounded-full ${isUnlocked ? 'bg-[#F5A623]' : 'bg-[#2EE58B]'}`}
                      style={{ width: `${isUnlocked ? 100 : pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: Stats & Weight Trend */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#F1F5F3]">Lifetime Stats</h2>
            <div className="divide-y divide-white/[0.06] text-sm">
              {[
                ['Total Meals Logged', profile.stats.totalMealsLogged.toLocaleString()],
                ['AI Food Analyses', profile.stats.totalAiAnalyses.toLocaleString()],
                ['Barcode Lookups', profile.stats.totalBarcodeScans.toLocaleString()],
                ['Total Steps Logged', profile.stats.totalSteps.toLocaleString()],
                ['Total Water Logged', formatWater(profile.stats.totalWaterMl, profile.unitSystem)],
                ['Total Coins Earned', `${profile.totalCoinsEarned.toLocaleString()} coins`],
                ['Best Streak', `${profile.bestStreak} days`],
                ['Current Height', formatHeight(profile.biometrics.heightCm, profile.unitSystem)],
                ['Calorie Target', `${profile.targets.calories.toLocaleString()} kcal`],
                ['Protein Target', `${profile.targets.proteinG} g`],
                [
                  'Macro Split',
                  (() => {
                    const m = getMacroPercentagesFromTargets(profile.targets);
                    return `${m.proteinPct}% P / ${m.carbsPct}% C / ${m.fatPct}% F`;
                  })(),
                ],
              ].map(([label, val]) => (
                <div key={label} className="flex items-center justify-between py-2.5">
                  <span className="text-[#9BB0A5]">{label}</span>
                  <span className="font-mono font-medium tabular-nums text-[#F1F5F3]">{val}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-5 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#2EE58B]" />
                <h2 className="text-base font-semibold text-[#F1F5F3]">Weight Check-In</h2>
              </div>
              <span className="text-xs text-[#6E8277]">
                Target: {formatWeight(profile.biometrics.targetWeightKg, profile.unitSystem)}
              </span>
            </div>

            <form onSubmit={handleAddWeight} className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={weightInput}
                onChange={(e) => setWeightInput(sanitizeDecimalInput(e.target.value, 6))}
                placeholder={profile.unitSystem === 'imperial' ? 'Weight (lbs)' : 'Weight (kg)'}
                className="w-full sm:w-36 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F3] focus:border-[#2EE58B] focus:outline-none"
              />
              <input
                type="text"
                autoComplete="off"
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
                placeholder="Optional note (e.g. morning weigh-in)"
                maxLength={160}
                className="flex-1 rounded-lg border border-white/[0.12] bg-[#0A0E0C] px-3 py-2 text-sm text-[#F1F5F3] focus:border-[#2EE58B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingWeight}
                className="rounded-lg bg-[#2EE58B] px-4 py-2 text-sm font-semibold text-[#07110C] hover:bg-[#25CC7A] disabled:opacity-50 whitespace-nowrap"
              >
                {savingWeight ? 'Saving...' : 'Log Weight'}
              </button>
            </form>

            <div className="h-64 w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid stroke="rgba(241,245,243,0.06)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="#6E8277" fontSize={12} />
                    <YAxis
                      stroke="#6E8277"
                      fontSize={12}
                      domain={['dataMin - 2', 'dataMax + 2']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111714',
                        border: '1px solid rgba(241,245,243,0.12)',
                        borderRadius: '10px',
                        color: '#F1F5F3',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="trend"
                      name={profile.unitSystem === 'imperial' ? 'Trend (lbs)' : 'Trend (kg)'}
                      stroke="#2EE58B"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="weight"
                      name={profile.unitSystem === 'imperial' ? 'Raw (lbs)' : 'Raw (kg)'}
                      stroke="#38BDF8"
                      strokeWidth={1.4}
                      strokeOpacity={0.55}
                      connectNulls
                      dot={{ fill: '#38BDF8', r: 3.5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-sm text-[#6E8277]">
                  Log your first weight entry above to start your trend chart.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
