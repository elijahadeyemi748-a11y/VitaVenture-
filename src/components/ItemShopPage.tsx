import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Coins,
  Eye,
  Grid,
  Lock,
  RotateCcw,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ACCESSORIES,
  DAILY_SHOP_EVERYDAY_COUNT,
  HOLIDAY_COLLECTIONS,
  formatShopCountdown,
  getAccessoryById,
  getActiveHolidays,
  getDailyShopRotationIds,
  getHolidayAvailabilityLabel,
  getHolidayDateLabel,
  getLocalDateKey,
  getMsUntilNextShopRotation,
  isAccessoryAvailableForPurchase,
  isHolidayActive,
} from '../data/accessories';
import { getCharacterById } from '../data/characters';
import { AccessoryItem, AccessorySlot, EquippedAccessories, HolidayTheme, UserProfile } from '../types/app';
import { getCharacterLevel, MAX_CHARACTER_LEVEL } from '../utils/nutrition';
import { AccessoryIcon, CharacterAvatar } from './CharacterAvatar';

interface ItemShopPageProps {
  profile: UserProfile;
  onBuyItems: (items: AccessoryItem[], equipAfter: boolean) => Promise<void>;
  onEquipSlot: (slot: AccessorySlot, itemId: string) => Promise<void>;
}

type PrimaryTab = 'today' | 'holidays' | 'wardrobe' | 'all';
type StatusFilter = 'all' | 'available' | 'owned' | 'locked';
type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'name';

const SEASON_GROUPS: {
  id: 'winter' | 'spring' | 'summer' | 'fall';
  label: string;
  accent: string;
  holidays: Exclude<HolidayTheme, 'everyday'>[];
}[] = [
  {
    id: 'winter',
    label: 'Winter',
    accent: '#38BDF8',
    holidays: ['new_years', 'lunar_new_year', 'valentines', 'christmas', 'hanukkah'],
  },
  {
    id: 'spring',
    label: 'Spring',
    accent: '#4ADE80',
    holidays: ['st_patricks', 'easter', 'earth_day', 'cinco_de_mayo'],
  },
  {
    id: 'summer',
    label: 'Summer',
    accent: '#FACC15',
    holidays: ['summer_solstice', 'fourth_of_july'],
  },
  {
    id: 'fall',
    label: 'Fall',
    accent: '#FB923C',
    holidays: ['halloween', 'diwali', 'thanksgiving'],
  },
];

const HOLIDAY_BANNER_ICON: Record<Exclude<HolidayTheme, 'everyday'>, string> = {
  christmas: 'xmas_santa_hat',
  hanukkah: 'han_star_kippah',
  new_years: 'ny_top_hat',
  lunar_new_year: 'lny_dragon_crown',
  valentines: 'val_heart_bopper',
  st_patricks: 'sp_leprechaun_hat',
  easter: 'ea_bunny_ears',
  earth_day: 'ed_sprout_crown',
  cinco_de_mayo: 'cm_sombrero',
  summer_solstice: 'sum_sun_hat',
  fourth_of_july: 'jul_star_hat',
  halloween: 'hal_witch_hat',
  diwali: 'diw_royal_turban',
  thanksgiving: 'tg_pilgrim_hat',
};

const SLOT_LABELS: Record<'all' | AccessorySlot, string> = {
  all: 'All Slots',
  head: 'Headgear',
  face: 'Eyewear',
  neck: 'Neck & Cape',
  prop: 'Props',
  aura: 'Auras',
};

export const ItemShopPage: React.FC<ItemShopPageProps> = ({
  profile,
  onBuyItems,
  onEquipSlot,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('today');
  const [selectedHoliday, setSelectedHoliday] = useState<Exclude<HolidayTheme, 'everyday'> | null>(
    null
  );
  const [slotFilter, setSlotFilter] = useState<'all' | AccessorySlot>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [previewEquipped, setPreviewEquipped] = useState<EquippedAccessories>({
    ...profile.equipped,
  });
  const [buying, setBuying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; msg: string } | null>(null);

  // Live countdown to midnight — automatically rotates shop & unlocks/locks holidays at 00:00
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setPreviewEquipped({ ...profile.equipped });
  }, [profile.equipped]);

  const dateKey = useMemo(() => getLocalDateKey(now), [now]);
  const rotationDate = useMemo(() => new Date(`${dateKey}T12:00:00`), [dateKey]);
  const activeHolidays = useMemo(() => getActiveHolidays(rotationDate), [rotationDate]);
  const primaryHoliday = activeHolidays[0] ?? null;
  const dailyRotationIds = useMemo(() => getDailyShopRotationIds(rotationDate), [rotationDate]);
  const countdownText = useMemo(() => formatShopCountdown(getMsUntilNextShopRotation(now)), [now]);

  const char = getCharacterById(profile.characterId);
  const charLevel = getCharacterLevel(profile);

  const ownedCount = profile.ownedAccessoryIds.filter((id) =>
    ACCESSORIES.some((a) => a.id === id)
  ).length;

  const todayHolidayItems = useMemo(
    () =>
      ACCESSORIES.filter(
        (item) =>
          item.holiday !== 'everyday' &&
          activeHolidays.includes(item.holiday) &&
          (slotFilter === 'all' || item.slot === slotFilter)
      ),
    [activeHolidays, slotFilter]
  );

  const todayEverydayItems = useMemo(
    () =>
      ACCESSORIES.filter(
        (item) =>
          item.holiday === 'everyday' &&
          dailyRotationIds.includes(item.id) &&
          (slotFilter === 'all' || item.slot === slotFilter)
      ),
    [dailyRotationIds, slotFilter]
  );

  const holidayDetailItems = useMemo(() => {
    if (!selectedHoliday) return [];
    return ACCESSORIES.filter(
      (item) => item.holiday === selectedHoliday && (slotFilter === 'all' || item.slot === slotFilter)
    );
  }, [selectedHoliday, slotFilter]);

  const wardrobeItems = useMemo(
    () =>
      ACCESSORIES.filter(
        (item) =>
          profile.ownedAccessoryIds.includes(item.id) &&
          (slotFilter === 'all' || item.slot === slotFilter)
      ).sort((a, b) => {
        const aWorn = profile.equipped[a.slot] === a.id ? 0 : 1;
        const bWorn = profile.equipped[b.slot] === b.id ? 0 : 1;
        if (aWorn !== bWorn) return aWorn - bWorn;
        return a.name.localeCompare(b.name);
      }),
    [profile.ownedAccessoryIds, profile.equipped, slotFilter]
  );

  const allFilteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ACCESSORIES.filter((item) => {
      if (slotFilter !== 'all' && item.slot !== slotFilter) return false;
      const owned = profile.ownedAccessoryIds.includes(item.id);
      const available = isAccessoryAvailableForPurchase(item, rotationDate);
      if (statusFilter === 'available' && (!available || owned)) return false;
      if (statusFilter === 'owned' && !owned) return false;
      if (statusFilter === 'locked' && (owned || available)) return false;
      if (q) {
        const holidayLabel = HOLIDAY_COLLECTIONS[item.holiday].label.toLowerCase();
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          holidayLabel.includes(q) ||
          SLOT_LABELS[item.slot].toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      const aAvail = isAccessoryAvailableForPurchase(a, rotationDate) ? 0 : 1;
      const bAvail = isAccessoryAvailableForPurchase(b, rotationDate) ? 0 : 1;
      if (aAvail !== bAvail) return aAvail - bAvail;
      const aHoliday = a.holiday !== 'everyday' && activeHolidays.includes(a.holiday) ? 0 : 1;
      const bHoliday = b.holiday !== 'everyday' && activeHolidays.includes(b.holiday) ? 0 : 1;
      if (aHoliday !== bHoliday) return aHoliday - bHoliday;
      return a.price - b.price;
    });
  }, [slotFilter, statusFilter, searchQuery, sortBy, profile.ownedAccessoryIds, rotationDate, activeHolidays]);

  const unownedPreviewItems = useMemo(() => {
    const ids = Object.values(previewEquipped).filter(Boolean);
    return ids
      .filter((id) => !profile.ownedAccessoryIds.includes(id))
      .map((id) => getAccessoryById(id))
      .filter((x): x is AccessoryItem => Boolean(x));
  }, [previewEquipped, profile.ownedAccessoryIds]);

  const purchasablePreviewItems = useMemo(
    () => unownedPreviewItems.filter((item) => isAccessoryAvailableForPurchase(item, rotationDate)),
    [unownedPreviewItems, rotationDate]
  );

  const lockedPreviewItems = useMemo(
    () => unownedPreviewItems.filter((item) => !isAccessoryAvailableForPurchase(item, rotationDate)),
    [unownedPreviewItems, rotationDate]
  );

  const previewTotalCost = useMemo(
    () => purchasablePreviewItems.reduce((sum, item) => sum + item.price, 0),
    [purchasablePreviewItems]
  );

  const handleToggleTry = (item: AccessoryItem) => {
    setFeedback(null);
    setPreviewEquipped((prev) => ({
      ...prev,
      [item.slot]: prev[item.slot] === item.id ? '' : item.id,
    }));
  };

  const handleBuySingle = async (item: AccessoryItem) => {
    setFeedback(null);
    if (!isAccessoryAvailableForPurchase(item, rotationDate)) {
      if (item.holiday === 'everyday') {
        setFeedback({
          type: 'error',
          msg: `${item.name} isn't in today's daily rotation. Check back when the shop refreshes in ${countdownText}!`,
        });
      } else {
        setFeedback({
          type: 'error',
          msg: `${item.name} is a ${HOLIDAY_COLLECTIONS[item.holiday].label} exclusive (${getHolidayAvailabilityLabel(item.holiday, rotationDate)}). You can still preview it on ${char.name}!`,
        });
      }
      return;
    }
    if (profile.coins < item.price) {
      setFeedback({
        type: 'error',
        msg: `Need ${item.price - profile.coins} more coins to buy ${item.name}. Log meals, water, or steps to earn coins.`,
      });
      return;
    }
    setBuying(true);
    try {
      await onBuyItems([item], true);
      setPreviewEquipped((prev) => ({ ...prev, [item.slot]: item.id }));
      setFeedback({ type: 'ok', msg: `Purchased and equipped ${item.name}.` });
    } catch (e: any) {
      setFeedback({ type: 'error', msg: e?.message || 'Purchase failed.' });
    } finally {
      setBuying(false);
    }
  };

  const handleBuyPreviewBundle = async () => {
    setFeedback(null);
    if (purchasablePreviewItems.length === 0) return;
    if (profile.coins < previewTotalCost) {
      setFeedback({
        type: 'error',
        msg: `Need ${previewTotalCost - profile.coins} more coins for this outfit.`,
      });
      return;
    }
    setBuying(true);
    try {
      await onBuyItems(purchasablePreviewItems, true);
      setFeedback({
        type: 'ok',
        msg: `Purchased ${purchasablePreviewItems.length} item${purchasablePreviewItems.length > 1 ? 's' : ''} and equipped your new look.`,
      });
    } catch (e: any) {
      setFeedback({ type: 'error', msg: e?.message || 'Purchase failed.' });
    } finally {
      setBuying(false);
    }
  };

  const handleEquipOwned = async (item: AccessoryItem) => {
    setFeedback(null);
    const isAlreadyEquipped = profile.equipped[item.slot] === item.id;
    const nextVal = isAlreadyEquipped ? '' : item.id;
    try {
      await onEquipSlot(item.slot, nextVal);
      setPreviewEquipped((prev) => ({ ...prev, [item.slot]: nextVal }));
    } catch (e: any) {
      setFeedback({ type: 'error', msg: e?.message || 'Could not update equipped item.' });
    }
  };

  const openHolidayCollection = (h: Exclude<HolidayTheme, 'everyday'>) => {
    setPrimaryTab('holidays');
    setSelectedHoliday(h);
    setSlotFilter('all');
  };

  const renderItemCard = (item: AccessoryItem) => {
    const owned = profile.ownedAccessoryIds.includes(item.id);
    const equipped = profile.equipped[item.slot] === item.id;
    const trying = previewEquipped[item.slot] === item.id;
    const availableToday = isAccessoryAvailableForPurchase(item, rotationDate);
    const colInfo = HOLIDAY_COLLECTIONS[item.holiday];
    const lockText =
      item.holiday === 'everyday'
        ? 'Tomorrow'
        : getHolidayAvailabilityLabel(item.holiday, rotationDate);

    return (
      <div
        key={item.id}
        className={`flex flex-col justify-between rounded-xl border bg-[#111714] p-3 sm:p-4 transition-colors ${
          trying
            ? 'border-[#2EE58B]/60'
            : owned
            ? 'border-[#2EE58B]/20 hover:border-[#2EE58B]/40'
            : 'border-white/[0.08] hover:border-white/[0.16]'
        }`}
      >
        <div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
            <div className="flex items-center justify-between sm:block shrink-0">
              <div
                className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A0E0C]"
                style={{
                  boxShadow: `inset 0 0 24px ${item.primaryColor}28`,
                }}
              >
                <AccessoryIcon accessoryId={item.id} slot={item.slot} size={32} />
              </div>
              <div className="sm:hidden">
                {owned ? (
                  <span className="text-[11px] font-medium text-[#2EE58B] shrink-0">Owned</span>
                ) : availableToday ? (
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#F5A623] shrink-0">
                    {item.price} c
                  </span>
                ) : (
                  <span className="flex items-center gap-0.5 text-[10px] font-medium text-[#6E8277] shrink-0">
                    <Lock className="h-3 w-3" />
                    Locked
                  </span>
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-xs sm:text-sm font-semibold text-[#F1F5F3]">
                  {item.name}
                </h3>
                <div className="hidden sm:block shrink-0">
                  {owned ? (
                    <span className="text-xs font-medium text-[#2EE58B]">Owned</span>
                  ) : availableToday ? (
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#F5A623]">
                      {item.price} c
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#6E8277]">
                      <Lock className="h-3 w-3" />
                      {item.holiday === 'everyday' ? 'Rotating' : 'Holiday Only'}
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-0.5 text-[11px] sm:text-xs text-[#6E8277] truncate">
                {colInfo.label} · {SLOT_LABELS[item.slot]}
                {!availableToday && !owned ? ` · ${lockText}` : ''}
              </p>
            </div>
          </div>
          <p className="mt-2 sm:mt-3 line-clamp-2 sm:line-clamp-none text-[11px] sm:text-xs leading-relaxed text-[#9BB0A5]">
            {item.description}
          </p>
        </div>

        <div className="mt-3 sm:mt-4 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => handleToggleTry(item)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
              trying
                ? 'border-[#2EE58B]/50 bg-[#2EE58B]/10 text-[#2EE58B]'
                : 'border-white/[0.1] bg-[#17201C] text-[#F1F5F3] hover:bg-[#1E2A25]'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">{trying ? 'On' : 'Try'}</span>
            <span className="hidden sm:inline">{trying ? 'Previewing' : 'Try On'}</span>
          </button>

          {owned ? (
            <button
              type="button"
              onClick={() => handleEquipOwned(item)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                equipped
                  ? 'bg-[#17201C] text-[#2EE58B] border border-[#2EE58B]/30'
                  : 'bg-[#2EE58B] text-[#07110C] hover:bg-[#25CC7A]'
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              {equipped ? 'Worn' : 'Equip'}
            </button>
          ) : availableToday ? (
            <button
              type="button"
              disabled={buying}
              onClick={() => handleBuySingle(item)}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#F5A623] px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#170F02] transition-colors hover:bg-[#E0951A] disabled:opacity-50 whitespace-nowrap"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              Buy
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleBuySingle(item)}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-[#0D1210] px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-medium text-[#6E8277] hover:text-[#9BB0A5] whitespace-nowrap"
            >
              {item.holiday === 'everyday' ? (
                <Clock className="h-3 w-3 shrink-0" />
              ) : (
                <Lock className="h-3 w-3 shrink-0" />
              )}
              <span className="truncate">
                {item.holiday === 'everyday'
                  ? 'Off Rotation'
                  : getHolidayDateLabel(item.holiday, rotationDate.getFullYear()).split('–')[0]?.trim()}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderSlotFilterBar = () => (
    <div className="flex max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1 rounded-lg bg-[#111714] p-1 border border-white/[0.06]">
      {(['all', 'head', 'face', 'neck', 'prop', 'aura'] as const).map((slot) => (
        <button
          key={slot}
          type="button"
          onClick={() => setSlotFilter(slot)}
          className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            slotFilter === slot
              ? 'bg-[#1E2B25] text-[#F1F5F3]'
              : 'text-[#6E8277] hover:text-[#F1F5F3]'
          }`}
        >
          {SLOT_LABELS[slot]}
        </button>
      ))}
    </div>
  );

  const primaryHolidayInfo = primaryHoliday ? HOLIDAY_COLLECTIONS[primaryHoliday] : null;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F1F5F3]">
            Item Shop &amp; Wardrobe
          </h1>
          <p className="mt-1 text-sm text-[#9BB0A5]">
            {DAILY_SHOP_EVERYDAY_COUNT} everyday items rotate fresh at midnight. Holiday rewards unlock strictly on their holiday — keep anything you earn year-round.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#111922] px-3.5 py-2.5">
            <Clock className="h-4 w-4 text-sky-400" />
            <div className="leading-tight">
              <div className="text-[10px] uppercase tracking-wider text-sky-300/80">Next Rotation</div>
              <div className="font-mono text-xs font-semibold tabular-nums text-[#F1F5F3]">
                {countdownText}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#F5A623]/30 bg-[#17201C] px-4 py-2.5">
            <Coins className="h-4 w-4 text-[#F5A623]" />
            <span className="font-mono text-base font-semibold tabular-nums text-[#F5A623]">
              {profile.coins.toLocaleString()}
            </span>
            <span className="text-xs text-[#9BB0A5]">coins</span>
          </div>
        </div>
      </div>

      {/* Live Holiday Today Banner */}
      {primaryHoliday && primaryHolidayInfo && (
        <div
          className="flex flex-col gap-3 rounded-2xl border bg-[#111714] px-4 py-3.5 sm:px-5 sm:py-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: `${primaryHolidayInfo.accent}50` }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-[#0A0E0C]"
              style={{
                borderColor: `${primaryHolidayInfo.accent}45`,
                boxShadow: `inset 0 0 22px ${primaryHolidayInfo.accent}24`,
              }}
            >
              <AccessoryIcon
                accessoryId={HOLIDAY_BANNER_ICON[primaryHoliday as Exclude<HolidayTheme, 'everyday'>]}
                slot="head"
                size={36}
              />
            </div>
            <div>
              <div
                className="flex items-center gap-2 text-xs font-medium"
                style={{ color: primaryHolidayInfo.accent }}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {getHolidayAvailabilityLabel(primaryHoliday, rotationDate)} ·{' '}
                  {getHolidayDateLabel(primaryHoliday, rotationDate.getFullYear())}
                </span>
              </div>
              <div className="text-base font-semibold text-[#F1F5F3]">
                {activeHolidays.length > 1
                  ? `${activeHolidays.map((h) => HOLIDAY_COLLECTIONS[h].label).join(' & ')} Live Today`
                  : `${primaryHolidayInfo.label} Rewards Are Live Today`}
              </div>
              <div className="text-xs text-[#9BB0A5]">
                Only available during this holiday — grab them before midnight!
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (primaryHoliday !== 'everyday') {
                openHolidayCollection(primaryHoliday);
              }
            }}
            className="shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold text-[#07110C] transition-colors whitespace-nowrap"
            style={{ backgroundColor: primaryHolidayInfo.accent }}
          >
            View {primaryHolidayInfo.label}
          </button>
        </div>
      )}

      {/* Clean 4-Tab Primary Navigation */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3 sm:pb-4">
        {[
          { id: 'today' as PrimaryTab, label: "Today's Shop", icon: Sparkles, count: todayHolidayItems.length + todayEverydayItems.length },
          { id: 'holidays' as PrimaryTab, label: 'Holiday Calendar', icon: Calendar, count: 14 },
          { id: 'wardrobe' as PrimaryTab, label: 'My Wardrobe', icon: Shirt, count: ownedCount },
          { id: 'all' as PrimaryTab, label: 'All Items', icon: Grid, count: ACCESSORIES.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = primaryTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPrimaryTab(tab.id);
                if (tab.id !== 'holidays') setSelectedHoliday(null);
              }}
              className={`flex items-center justify-center sm:justify-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#2EE58B] text-[#07110C]'
                  : 'border border-white/[0.08] bg-[#111714] text-[#9BB0A5] hover:bg-[#17201C] hover:text-[#F1F5F3]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                  active ? 'bg-[#07110C]/20 text-[#07110C]' : 'bg-white/[0.06] text-[#6E8277]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 items-start">
        {/* Main Content Column */}
        <div className="order-last lg:order-first lg:col-span-8 space-y-5">
          {/* TAB 1: TODAY'S SHOP (cleanly sectioned) */}
          {primaryTab === 'today' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renderSlotFilterBar()}
                <span className="font-mono text-xs text-[#6E8277] tabular-nums">
                  {dateKey}
                </span>
              </div>

              {/* Section A: Live Holiday Exclusives */}
              {activeHolidays.length > 0 && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F1F5F3]">
                        Live Holiday Exclusives
                      </h2>
                      <p className="text-xs text-[#9BB0A5]">
                        Available strictly during{' '}
                        {activeHolidays.map((h) => HOLIDAY_COLLECTIONS[h].label).join(' & ')}
                      </p>
                    </div>
                    <span
                      className="font-mono text-[11px] font-medium tabular-nums"
                      style={{ color: primaryHolidayInfo?.accent || '#F5A623' }}
                    >
                      Ends in {countdownText}
                    </span>
                  </div>
                  {todayHolidayItems.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                      {todayHolidayItems.map(renderItemCard)}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#111714] p-4 text-center text-xs text-[#6E8277]">
                      No holiday exclusives in this slot. Switch to All Slots to view them all.
                    </div>
                  )}
                </section>
              )}

              {/* Section B: Daily Rotating Picks */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#F1F5F3]">
                      Daily Rotating Picks
                    </h2>
                    <p className="text-xs text-[#9BB0A5]">
                      {DAILY_SHOP_EVERYDAY_COUNT} of 8 everyday accessories featured today
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-medium tabular-nums text-sky-300">
                    Refreshes {countdownText}
                  </span>
                </div>
                {todayEverydayItems.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    {todayEverydayItems.map(renderItemCard)}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#111714] p-4 text-center text-xs text-[#6E8277]">
                    No everyday items in this slot today. Try All Slots or check back at midnight!
                  </div>
                )}
              </section>

              {activeHolidays.length === 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111714] px-4 py-3">
                  <div className="text-xs text-[#9BB0A5]">
                    No seasonal holiday is active today. Browse all 14 upcoming holidays and preview their outfits.
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrimaryTab('holidays')}
                    className="shrink-0 rounded-lg border border-white/[0.12] bg-[#17201C] px-3 py-1.5 text-xs font-medium text-[#F1F5F3] hover:bg-[#1E2A25] whitespace-nowrap"
                  >
                    Open Calendar
                  </button>
                </div>
              )}
            </>
          )}

          {/* TAB 2: HOLIDAY CALENDAR (grouped by season) */}
          {primaryTab === 'holidays' && !selectedHoliday && (
            <div className="space-y-5">
              {SEASON_GROUPS.map((season) => (
                <section key={season.id} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: season.accent }}
                    />
                    <h2 className="text-sm font-semibold text-[#F1F5F3]">{season.label}</h2>
                    <span className="text-xs text-[#6E8277]">
                      {season.holidays.length} collections
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                    {season.holidays.map((hKey) => {
                      const col = HOLIDAY_COLLECTIONS[hKey];
                      const live = isHolidayActive(hKey, rotationDate);
                      const colItems = ACCESSORIES.filter((a) => a.holiday === hKey);
                      const ownedInCol = colItems.filter((a) =>
                        profile.ownedAccessoryIds.includes(a.id)
                      ).length;
                      const pct = Math.round((ownedInCol / Math.max(1, colItems.length)) * 100);
                      return (
                        <button
                          key={hKey}
                          type="button"
                          onClick={() => openHolidayCollection(hKey)}
                          className="flex flex-col gap-3 rounded-xl border bg-[#111714] p-3.5 text-left transition-colors hover:bg-[#161E1A]"
                          style={{
                            borderColor: live ? `${col.accent}70` : 'rgba(255,255,255,0.08)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border bg-[#0A0E0C]"
                                style={{
                                  borderColor: `${col.accent}35`,
                                  boxShadow: `inset 0 0 18px ${col.accent}22`,
                                }}
                              >
                                <AccessoryIcon
                                  accessoryId={HOLIDAY_BANNER_ICON[hKey]}
                                  slot="head"
                                  size={30}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-[#F1F5F3]">
                                  {col.label}
                                </div>
                                <div className="truncate text-[11px] text-[#6E8277]">
                                  {getHolidayDateLabel(hKey, rotationDate.getFullYear())}
                                </div>
                              </div>
                            </div>
                            <span
                              className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                              style={
                                live
                                  ? { backgroundColor: `${col.accent}25`, color: col.accent }
                                  : { backgroundColor: 'rgba(255,255,255,0.06)', color: '#6E8277' }
                              }
                            >
                              {live ? 'LIVE' : 'Locked'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] text-[#9BB0A5]">
                              <span>Collection progress</span>
                              <span className="font-mono tabular-nums">
                                {ownedInCol}/{colItems.length} owned
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: col.accent,
                                }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* TAB 2B: SELECTED HOLIDAY COLLECTION */}
          {primaryTab === 'holidays' && selectedHoliday && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedHoliday(null)}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#111714] px-3 py-1.5 text-xs font-medium text-[#F1F5F3] hover:bg-[#17201C]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Holiday Calendar
                </button>
                {renderSlotFilterBar()}
              </div>

              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-[#111714] px-4 py-3"
                style={{
                  borderColor: isHolidayActive(selectedHoliday, rotationDate)
                    ? `${HOLIDAY_COLLECTIONS[selectedHoliday].accent}60`
                    : 'rgba(255,255,255,0.08)',
                }}
              >
                <div>
                  <div className="text-sm font-semibold text-[#F1F5F3]">
                    {HOLIDAY_COLLECTIONS[selectedHoliday].label} ·{' '}
                    <span className="text-xs font-normal text-[#6E8277]">
                      {getHolidayDateLabel(selectedHoliday, rotationDate.getFullYear())}
                    </span>
                  </div>
                  <div className="text-xs text-[#9BB0A5]">
                    {HOLIDAY_COLLECTIONS[selectedHoliday].description}
                  </div>
                </div>
                <span
                  className="text-xs font-semibold shrink-0"
                  style={{
                    color: isHolidayActive(selectedHoliday, rotationDate)
                      ? HOLIDAY_COLLECTIONS[selectedHoliday].accent
                      : '#6E8277',
                  }}
                >
                  {getHolidayAvailabilityLabel(selectedHoliday, rotationDate)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {holidayDetailItems.map(renderItemCard)}
              </div>
            </div>
          )}

          {/* TAB 3: MY WARDROBE */}
          {primaryTab === 'wardrobe' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renderSlotFilterBar()}
                <span className="font-mono text-xs text-[#2EE58B] tabular-nums">
                  {ownedCount} / {ACCESSORIES.length} collected
                </span>
              </div>
              {wardrobeItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#111714] p-8 text-center space-y-3">
                  <p className="text-sm text-[#9BB0A5]">
                    {ownedCount === 0
                      ? "You haven't unlocked any items yet. Check out Today's Shop to spend your earned coins!"
                      : 'No owned items in this slot yet.'}
                  </p>
                  {ownedCount === 0 && (
                    <button
                      type="button"
                      onClick={() => setPrimaryTab('today')}
                      className="rounded-lg bg-[#2EE58B] px-4 py-2 text-xs font-semibold text-[#07110C] hover:bg-[#25CC7A]"
                    >
                      Go to Today&apos;s Shop
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {wardrobeItems.map(renderItemCard)}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ALL ITEMS (Search + Status + Slot + Sort) */}
          {primaryTab === 'all' && (
            <div className="space-y-3.5">
              {/* Search & Sort Row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E8277]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search items, holidays, or slots..."
                    className="w-full rounded-xl border border-white/[0.1] bg-[#111714] py-2.5 pl-9 pr-8 text-xs sm:text-sm text-[#F1F5F3] placeholder:text-[#6E8277] focus:border-[#2EE58B] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E8277] hover:text-[#F1F5F3]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-xl border border-white/[0.1] bg-[#111714] px-3 py-2.5 text-xs text-[#F1F5F3] focus:border-[#2EE58B] focus:outline-none"
                >
                  <option value="featured">Sort: Available First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name">Name: A–Z</option>
                </select>
              </div>

              {/* Status & Slot Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#111714] p-1 border border-white/[0.06]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'available', label: 'Available Today' },
                      { id: 'owned', label: 'Owned' },
                      { id: 'locked', label: 'Locked' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStatusFilter(st.id)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        statusFilter === st.id
                          ? 'bg-[#2EE58B] text-[#07110C]'
                          : 'text-[#6E8277] hover:text-[#F1F5F3]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                {renderSlotFilterBar()}
              </div>

              <div className="flex items-center justify-between text-xs text-[#6E8277]">
                <span className="tabular-nums">
                  {allFilteredItems.length} item{allFilteredItems.length === 1 ? '' : 's'} found
                </span>
                {(searchQuery || statusFilter !== 'all' || slotFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setSlotFilter('all');
                    }}
                    className="text-[#2EE58B] hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {allFilteredItems.length === 0 ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#111714] p-6 text-center text-sm text-[#9BB0A5]">
                  No items match your filters. Try clearing your search or switching status.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {allFilteredItems.map(renderItemCard)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Live Try-On Stage (shown first on mobile) */}
        <div className="order-first lg:order-last lg:col-span-4 lg:sticky lg:top-6 space-y-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#111714] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#F1F5F3]">Live Try-On Stage</h2>
                <p className="text-xs text-[#6E8277]">
                  {char.name} · Lvl {charLevel}/{MAX_CHARACTER_LEVEL}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEquipped({ ...profile.equipped })}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[#9BB0A5] hover:bg-[#17201C] hover:text-[#F1F5F3]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            <div className="mt-4 flex justify-center">
              <CharacterAvatar
                characterId={profile.characterId}
                level={charLevel}
                equipped={previewEquipped}
                size={230}
                showBackdrop
                className="!h-[172px] !w-[172px] sm:!h-[230px] sm:!w-[230px]"
              />
            </div>

            {/* Active slots list */}
            <div className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06] text-xs">
              {(['head', 'face', 'neck', 'prop', 'aura'] as AccessorySlot[]).map((slot) => {
                const item = getAccessoryById(previewEquipped[slot]);
                const owned = item ? profile.ownedAccessoryIds.includes(item.id) : true;
                const availableToday = item
                  ? isAccessoryAvailableForPurchase(item, rotationDate)
                  : true;
                return (
                  <div key={slot} className="flex items-center justify-between py-2">
                    <span className="text-[#6E8277]">{SLOT_LABELS[slot]}</span>
                    {item ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate font-medium text-[#F1F5F3]">{item.name}</span>
                        {!owned && (
                          <span
                            className={`font-mono tabular-nums shrink-0 ${
                              availableToday ? 'text-[#F5A623]' : 'text-[#6E8277]'
                            }`}
                          >
                            {availableToday
                              ? `${item.price}c`
                              : item.holiday === 'everyday'
                              ? 'Locked'
                              : 'Holiday'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[#4B5D54]">None</span>
                    )}
                  </div>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                  feedback.type === 'ok'
                    ? 'border-[#2EE58B]/30 bg-[#2EE58B]/10 text-[#2EE58B]'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                {feedback.msg}
              </div>
            )}

            {purchasablePreviewItems.length > 0 ? (
              <button
                type="button"
                disabled={buying || profile.coins < previewTotalCost}
                onClick={handleBuyPreviewBundle}
                className="mt-4 w-full rounded-lg bg-[#2EE58B] px-4 py-2.5 text-sm font-semibold text-[#07110C] transition-colors hover:bg-[#25CC7A] disabled:opacity-45"
              >
                {profile.coins < previewTotalCost
                  ? `Need ${previewTotalCost - profile.coins} more coins`
                  : `Buy Today's Outfit (${previewTotalCost} coins)`}
              </button>
            ) : lockedPreviewItems.length > 0 ? (
              <p className="mt-4 text-center text-xs text-[#6E8277]">
                Previewing locked item{lockedPreviewItems.length > 1 ? 's' : ''}. Holiday rewards unlock only on that holiday, and everyday items rotate daily.
              </p>
            ) : (
              <p className="mt-4 text-center text-xs text-[#6E8277]">
                Select any item to test it on your avatar before buying.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
