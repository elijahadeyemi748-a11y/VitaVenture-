import { AccessoryItem, HolidayTheme } from '../types/app';

export interface HolidayCollectionInfo {
  label: string;
  badge: string;
  accent: string;
  description: string;
  seasonLabel: string;
  startMonth?: number; // 1-12
  startDay?: number;   // 1-31
  endMonth?: number;   // 1-12
  endDay?: number;     // 1-31
}

export const HOLIDAY_COLLECTIONS: Record<HolidayTheme, HolidayCollectionInfo> = {
  everyday: {
    label: 'Everyday Gear',
    badge: 'Rotates Daily',
    accent: '#2EE58B',
    description: '4 everyday essentials rotate into the shop fresh every day at midnight.',
    seasonLabel: 'Daily Rotation',
  },
  christmas: {
    label: 'Christmas',
    badge: 'Christmas Only',
    accent: '#EF4444',
    description: 'Festive hats, frost scarves, candy canes, and snowfall.',
    seasonLabel: 'Dec 24 – Dec 25',
    startMonth: 12,
    startDay: 24,
    endMonth: 12,
    endDay: 25,
  },
  new_years: {
    label: "New Year's",
    badge: "New Year's Only",
    accent: '#FACC15',
    description: 'Midnight top hats, party shades, sparklers, and fireworks.',
    seasonLabel: 'Dec 31 – Jan 1',
    startMonth: 12,
    startDay: 31,
    endMonth: 1,
    endDay: 1,
  },
  st_patricks: {
    label: "St. Patrick's Day",
    badge: 'Holiday Only',
    accent: '#22C55E',
    description: 'Leprechaun hats, clover shades, gold pots, and rainbows.',
    seasonLabel: 'Mar 17',
    startMonth: 3,
    startDay: 17,
    endMonth: 3,
    endDay: 17,
  },
  easter: {
    label: 'Easter',
    badge: 'Easter Only',
    accent: '#F472B6',
    description: 'Bunny ears, floral crowns, egg baskets, and spring petals.',
    seasonLabel: 'Easter Sunday',
  },
  halloween: {
    label: 'Halloween',
    badge: 'Halloween Only',
    accent: '#F97316',
    description: 'Witch hats, vampire capes, jack-o’-lantern pails, and mist.',
    seasonLabel: 'Oct 31',
    startMonth: 10,
    startDay: 31,
    endMonth: 10,
    endDay: 31,
  },
  thanksgiving: {
    label: 'Thanksgiving',
    badge: 'Thanksgiving Only',
    accent: '#D97706',
    description: 'Pilgrim hats, leaf crowns, cornucopias, and cozy plaid.',
    seasonLabel: '4th Thu of Nov',
  },
  hanukkah: {
    label: 'Hanukkah',
    badge: 'Hanukkah Only',
    accent: '#38BDF8',
    description: 'Star crowns, sapphire scarves, menorahs, and glowing blue light.',
    seasonLabel: '8 Nights of Hanukkah',
  },
  lunar_new_year: {
    label: 'Lunar New Year',
    badge: 'Holiday Only',
    accent: '#EF4444',
    description: 'Dragon crowns, silk collars, paper lanterns, and golden embers.',
    seasonLabel: 'Lunar New Year Day',
  },
  valentines: {
    label: "Valentine's Day",
    badge: "Valentine's Only",
    accent: '#EC4899',
    description: 'Heart boppers, rosy shades, cupid bows, and floating petals.',
    seasonLabel: 'Feb 14',
    startMonth: 2,
    startDay: 14,
    endMonth: 2,
    endDay: 14,
  },
  earth_day: {
    label: 'Earth Day',
    badge: 'Earth Day Only',
    accent: '#10B981',
    description: 'Sprout crowns, eco goggles, moss capes, and fresh saplings.',
    seasonLabel: 'Apr 22',
    startMonth: 4,
    startDay: 22,
    endMonth: 4,
    endDay: 22,
  },
  cinco_de_mayo: {
    label: 'Cinco de Mayo',
    badge: 'Holiday Only',
    accent: '#14B8A6',
    description: 'Embroidered sombreros, serape scarves, maracas, and papel picado.',
    seasonLabel: 'May 5',
    startMonth: 5,
    startDay: 5,
    endMonth: 5,
    endDay: 5,
  },
  fourth_of_july: {
    label: '4th of July',
    badge: 'Holiday Only',
    accent: '#3B82F6',
    description: 'Star top hats, patriot shades, rocket pops, and bright starbursts.',
    seasonLabel: 'Jul 4',
    startMonth: 7,
    startDay: 4,
    endMonth: 7,
    endDay: 4,
  },
  summer_solstice: {
    label: 'Summer Festival',
    badge: 'Solstice Only',
    accent: '#F59E0B',
    description: 'Sun hats, reef shades, hibiscus leis, and golden beach rays.',
    seasonLabel: 'Jun 21',
    startMonth: 6,
    startDay: 21,
    endMonth: 6,
    endDay: 21,
  },
  diwali: {
    label: 'Diwali',
    badge: 'Diwali Only',
    accent: '#E879F9',
    description: 'Jeweled turbans, marigold shawls, glowing diyas, and rangoli light.',
    seasonLabel: 'Diwali Day',
  },
};

const ALL_HOLIDAY_THEMES: HolidayTheme[] = [
  'christmas',
  'hanukkah',
  'new_years',
  'lunar_new_year',
  'valentines',
  'st_patricks',
  'easter',
  'earth_day',
  'cinco_de_mayo',
  'summer_solstice',
  'fourth_of_july',
  'halloween',
  'diwali',
  'thanksgiving',
];

const LUNAR_NEW_YEAR_DATES: Record<number, [number, number]> = {
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
};

const DIWALI_DATES: Record<number, [number, number]> = {
  2025: [10, 20],
  2026: [11, 8],
  2027: [10, 29],
  2028: [10, 17],
  2029: [11, 5],
  2030: [10, 26],
  2031: [11, 14],
  2032: [11, 2],
};

// [startMonth, startDay, endMonth, endDay] for the 8 nights of Hanukkah
const HANUKKAH_RANGES: Record<number, [number, number, number, number]> = {
  2025: [12, 14, 12, 22],
  2026: [12, 4, 12, 12],
  2027: [12, 24, 1, 1],
  2028: [12, 12, 12, 20],
  2029: [12, 1, 12, 9],
  2030: [12, 20, 12, 28],
  2031: [12, 9, 12, 17],
  2032: [11, 27, 12, 5],
};

function mdValue(month: number, day: number): number {
  return month * 100 + day;
}

function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function getThanksgivingDate(year: number): Date {
  const nov1 = new Date(year, 10, 1);
  const firstThursday = 1 + ((4 - nov1.getDay() + 7) % 7);
  return new Date(year, 10, firstThursday + 21);
}

function formatMonthDay(month: number, day: number): string {
  return new Date(2026, month - 1, day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function getHolidayDateRange(
  theme: HolidayTheme,
  year: number
): { startMonth: number; startDay: number; endMonth: number; endDay: number } | null {
  if (theme === 'everyday') return null;
  if (theme === 'easter') {
    const d = getEasterSunday(year);
    return { startMonth: d.getMonth() + 1, startDay: d.getDate(), endMonth: d.getMonth() + 1, endDay: d.getDate() };
  }
  if (theme === 'thanksgiving') {
    const d = getThanksgivingDate(year);
    return { startMonth: d.getMonth() + 1, startDay: d.getDate(), endMonth: d.getMonth() + 1, endDay: d.getDate() };
  }
  if (theme === 'lunar_new_year') {
    const [m, d] = LUNAR_NEW_YEAR_DATES[year] ?? [2, 1];
    return { startMonth: m, startDay: d, endMonth: m, endDay: d };
  }
  if (theme === 'diwali') {
    const [m, d] = DIWALI_DATES[year] ?? [11, 1];
    return { startMonth: m, startDay: d, endMonth: m, endDay: d };
  }
  if (theme === 'hanukkah') {
    const [sm, sd, em, ed] = HANUKKAH_RANGES[year] ?? [12, 10, 12, 18];
    return { startMonth: sm, startDay: sd, endMonth: em, endDay: ed };
  }
  const info = HOLIDAY_COLLECTIONS[theme];
  if (!info.startMonth || !info.startDay || !info.endMonth || !info.endDay) return null;
  return {
    startMonth: info.startMonth,
    startDay: info.startDay,
    endMonth: info.endMonth,
    endDay: info.endDay,
  };
}

export function isHolidayActive(theme: HolidayTheme, date = new Date()): boolean {
  if (theme === 'everyday') return true;
  const year = date.getFullYear();
  const current = mdValue(date.getMonth() + 1, date.getDate());
  const curRange = getHolidayDateRange(theme, year);
  if (curRange) {
    const start = mdValue(curRange.startMonth, curRange.startDay);
    const end = mdValue(curRange.endMonth, curRange.endDay);
    if (start <= end) {
      if (current >= start && current <= end) return true;
    } else {
      // Starts in late `year` and wraps into early `year + 1`
      if (current >= start) return true;
    }
  }
  const prevRange = getHolidayDateRange(theme, year - 1);
  if (prevRange) {
    const pStart = mdValue(prevRange.startMonth, prevRange.startDay);
    const pEnd = mdValue(prevRange.endMonth, prevRange.endDay);
    if (pStart > pEnd && current <= pEnd) return true;
  }
  return false;
}

export function getActiveHolidays(date = new Date()): HolidayTheme[] {
  return ALL_HOLIDAY_THEMES.filter((h) => isHolidayActive(h, date));
}

export function getActiveHoliday(date = new Date()): HolidayTheme | null {
  return getActiveHolidays(date)[0] || null;
}

export function getHolidayDateLabel(theme: HolidayTheme, year = new Date().getFullYear()): string {
  if (theme === 'everyday') return 'Rotates Daily';
  const range = getHolidayDateRange(theme, year);
  if (!range) return HOLIDAY_COLLECTIONS[theme].seasonLabel;
  const startText = formatMonthDay(range.startMonth, range.startDay);
  const endText = formatMonthDay(range.endMonth, range.endDay);
  return startText === endText ? startText : `${startText} – ${endText}`;
}

export function getHolidayDaysRemaining(theme: HolidayTheme, date = new Date()): number | null {
  if (theme === 'everyday' || !isHolidayActive(theme, date)) return null;
  const year = date.getFullYear();
  const range = getHolidayDateRange(theme, year);
  if (!range) return null;
  const startOfToday = new Date(year, date.getMonth(), date.getDate());
  let endYear = year;
  if (mdValue(range.endMonth, range.endDay) < mdValue(range.startMonth, range.startDay) && date.getMonth() + 1 >= range.startMonth) {
    endYear += 1;
  }
  const endDate = new Date(endYear, range.endMonth - 1, range.endDay);
  const diffDays = Math.round((endDate.getTime() - startOfToday.getTime()) / 86_400_000);
  return Math.max(0, diffDays);
}

export function getHolidayAvailabilityLabel(theme: HolidayTheme, date = new Date()): string {
  if (theme === 'everyday') return 'Daily Rotation';
  if (isHolidayActive(theme, date)) {
    const left = getHolidayDaysRemaining(theme, date);
    if (left === 0) return 'Today Only';
    if (left === 1) return 'Ends Tomorrow';
    return left !== null ? `Live · ${left} days left` : 'Live Today';
  }
  const year = date.getFullYear();
  const thisYearRange = getHolidayDateRange(theme, year);
  const currentMd = mdValue(date.getMonth() + 1, date.getDate());
  const nextRange =
    thisYearRange && mdValue(thisYearRange.startMonth, thisYearRange.startDay) > currentMd
      ? thisYearRange
      : getHolidayDateRange(theme, year + 1);
  if (nextRange) {
    return `Only on ${formatMonthDay(nextRange.startMonth, nextRange.startDay)}`;
  }
  return `Only on ${HOLIDAY_COLLECTIONS[theme].seasonLabel}`;
}

// ---- Daily Rotating Shop Helpers ----
export const DAILY_SHOP_EVERYDAY_COUNT = 4;

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededNext(state: number): number {
  // Mulberry32 step
  let t = (state + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Deterministic daily rotation of everyday shop items that changes at local midnight every day. */
export function getDailyShopRotationIds(date = new Date()): string[] {
  const everydayItems = ACCESSORIES.filter((item) => item.holiday === 'everyday');
  const count = Math.min(DAILY_SHOP_EVERYDAY_COUNT, everydayItems.length);
  const key = getLocalDateKey(date);
  let state = hashSeed(`vitaventure-daily-shop-${key}`);
  const pool = [...everydayItems];
  for (let i = pool.length - 1; i > 0; i--) {
    state = (state + 0x9e3779b9) >>> 0;
    const j = Math.floor(seededNext(state) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((item) => item.id);
}

export function isItemInDailyShop(item: AccessoryItem, date = new Date()): boolean {
  if (item.holiday === 'everyday') {
    return getDailyShopRotationIds(date).includes(item.id);
  }
  return isHolidayActive(item.holiday, date);
}

export function getMsUntilNextShopRotation(date = new Date()): number {
  const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, nextMidnight.getTime() - date.getTime());
}

export function formatShopCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function isAccessoryAvailableForPurchase(
  item: AccessoryItem,
  date = new Date()
): boolean {
  return isItemInDailyShop(item, date);
}

export const ACCESSORIES: AccessoryItem[] = [
  // ---- EVERYDAY GEAR ----
  {
    id: 'sweatband',
    name: 'Emerald Sweatband',
    slot: 'head',
    holiday: 'everyday',
    price: 60,
    rarity: 'Common',
    description: 'Crisp athletic headband for cardio and step streaks.',
    primaryColor: '#2EE58B',
    secondaryColor: '#0A3320',
  },
  {
    id: 'chef_toque',
    name: 'Macro Chef Hat',
    slot: 'head',
    holiday: 'everyday',
    price: 120,
    rarity: 'Common',
    description: 'Classic white chef hat for home meal-preppers.',
    primaryColor: '#F8FAFC',
    secondaryColor: '#CBD5E1',
  },
  {
    id: 'gold_crown',
    name: 'Streak Sovereign Crown',
    slot: 'head',
    holiday: 'everyday',
    price: 380,
    rarity: 'Epic',
    description: 'Forged amber crown honoring unmatched discipline.',
    primaryColor: '#F5A623',
    secondaryColor: '#FEF08A',
  },
  {
    id: 'aviators',
    name: 'Amber Aviators',
    slot: 'face',
    holiday: 'everyday',
    price: 90,
    rarity: 'Common',
    description: 'Sleek tinted lenses for sunny outdoor walks.',
    primaryColor: '#1E293B',
    secondaryColor: '#F5A623',
  },
  {
    id: 'emerald_cape',
    name: 'Guardian Cape',
    slot: 'neck',
    holiday: 'everyday',
    price: 160,
    rarity: 'Rare',
    description: 'Flowing emerald mantle inspired by the VitaVenture crest.',
    primaryColor: '#10B981',
    secondaryColor: '#F5A623',
  },
  {
    id: 'dumbbell_prop',
    name: 'Iron Dumbbell',
    slot: 'prop',
    holiday: 'everyday',
    price: 110,
    rarity: 'Common',
    description: 'Compact hex dumbbell representing strength goals.',
    primaryColor: '#94A3B8',
    secondaryColor: '#1E293B',
  },
  {
    id: 'shaker_prop',
    name: 'Protein Shaker',
    slot: 'prop',
    holiday: 'everyday',
    price: 85,
    rarity: 'Common',
    description: 'Frosty shaker bottle for hitting daily protein targets.',
    primaryColor: '#2EE58B',
    secondaryColor: '#E2E8F0',
  },
  {
    id: 'leaf_aura',
    name: 'Pixel Leaf Aura',
    slot: 'aura',
    holiday: 'everyday',
    price: 220,
    rarity: 'Rare',
    description: 'Orbiting emerald pixel leaves and golden sparkles.',
    primaryColor: '#2EE58B',
    secondaryColor: '#F5A623',
  },

  // ---- CHRISTMAS ----
  {
    id: 'xmas_santa_hat',
    name: 'Santa Cap',
    slot: 'head',
    holiday: 'christmas',
    price: 140,
    rarity: 'Seasonal',
    description: 'Velvet crimson hat trimmed with fluffy winter shearling.',
    primaryColor: '#DC2626',
    secondaryColor: '#F8FAFC',
  },
  {
    id: 'xmas_antlers',
    name: 'Reindeer Antlers',
    slot: 'head',
    holiday: 'christmas',
    price: 160,
    rarity: 'Seasonal',
    description: 'Cozy woodland antlers with tiny holly berries.',
    primaryColor: '#92400E',
    secondaryColor: '#EF4444',
  },
  {
    id: 'xmas_scarf',
    name: 'Frost Knit Scarf',
    slot: 'neck',
    holiday: 'christmas',
    price: 110,
    rarity: 'Seasonal',
    description: 'Warm red-and-cream striped scarf for winter steps.',
    primaryColor: '#EF4444',
    secondaryColor: '#F8FAFC',
  },
  {
    id: 'xmas_candy_cane',
    name: 'Peppermint Cane',
    slot: 'prop',
    holiday: 'christmas',
    price: 120,
    rarity: 'Seasonal',
    description: 'Classic peppermint staff with festive crimson stripes.',
    primaryColor: '#F8FAFC',
    secondaryColor: '#DC2626',
  },
  {
    id: 'xmas_snow_aura',
    name: 'Snowfall Aura',
    slot: 'aura',
    holiday: 'christmas',
    price: 240,
    rarity: 'Seasonal',
    description: 'Gentle falling snow crystals and crisp winter glow.',
    primaryColor: '#E0F2FE',
    secondaryColor: '#38BDF8',
  },

  // ---- HALLOWEEN ----
  {
    id: 'hal_witch_hat',
    name: 'Midnight Witch Hat',
    slot: 'head',
    holiday: 'halloween',
    price: 150,
    rarity: 'Seasonal',
    description: 'Pointed obsidian hat cinched with a glowing pumpkin buckle.',
    primaryColor: '#3B0764',
    secondaryColor: '#F97316',
  },
  {
    id: 'hal_bat_mask',
    name: 'Bat Wing Mask',
    slot: 'face',
    holiday: 'halloween',
    price: 130,
    rarity: 'Seasonal',
    description: 'Sleek nocturnal domino mask for costume-night logging.',
    primaryColor: '#1E1B4B',
    secondaryColor: '#A855F7',
  },
  {
    id: 'hal_vampire_cape',
    name: 'Vampire Collar Cape',
    slot: 'neck',
    holiday: 'halloween',
    price: 180,
    rarity: 'Seasonal',
    description: 'High-collared crimson-lined cloak for spooky elegance.',
    primaryColor: '#1F1B24',
    secondaryColor: '#DC2626',
  },
  {
    id: 'hal_pumpkin_pail',
    name: "Jack-o'-Lantern Pail",
    slot: 'prop',
    holiday: 'halloween',
    price: 125,
    rarity: 'Seasonal',
    description: 'Glowing carved pumpkin bucket—zero candy calories required.',
    primaryColor: '#F97316',
    secondaryColor: '#FDE047',
  },
  {
    id: 'hal_mist_aura',
    name: 'Phantom Mist Aura',
    slot: 'aura',
    holiday: 'halloween',
    price: 240,
    rarity: 'Seasonal',
    description: 'Swirling twilight violet haze with floating embers.',
    primaryColor: '#A855F7',
    secondaryColor: '#F97316',
  },

  // ---- NEW YEAR'S ----
  {
    id: 'ny_top_hat',
    name: 'Midnight Top Hat',
    slot: 'head',
    holiday: 'new_years',
    price: 170,
    rarity: 'Seasonal',
    description: 'Glossy obsidian top hat with a gilded celebration band.',
    primaryColor: '#18181B',
    secondaryColor: '#FACC15',
  },
  {
    id: 'ny_party_shades',
    name: 'Starlight Shades',
    slot: 'face',
    holiday: 'new_years',
    price: 120,
    rarity: 'Seasonal',
    description: 'Gilded star-framed countdown glasses.',
    primaryColor: '#FACC15',
    secondaryColor: '#FEF9C3',
  },
  {
    id: 'ny_bowtie',
    name: 'Gold Foil Scarf',
    slot: 'neck',
    holiday: 'new_years',
    price: 110,
    rarity: 'Seasonal',
    description: 'Tailored champagne-gold celebration cravat.',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF08A',
  },
  {
    id: 'ny_sparkler',
    name: 'Golden Sparkler',
    slot: 'prop',
    holiday: 'new_years',
    price: 140,
    rarity: 'Seasonal',
    description: 'Dazzling countdown sparkler bursting with gold rays.',
    primaryColor: '#FDE047',
    secondaryColor: '#F59E0B',
  },
  {
    id: 'ny_fireworks_aura',
    name: 'Fireworks Aura',
    slot: 'aura',
    holiday: 'new_years',
    price: 280,
    rarity: 'Seasonal',
    description: 'Bursting midnight gold and emerald starbursts.',
    primaryColor: '#FACC15',
    secondaryColor: '#2EE58B',
  },

  // ---- THANKSGIVING ----
  {
    id: 'tg_pilgrim_hat',
    name: 'Harvest Pilgrim Hat',
    slot: 'head',
    holiday: 'thanksgiving',
    price: 135,
    rarity: 'Seasonal',
    description: 'Traditional brimmed hat clasped with a warm brass buckle.',
    primaryColor: '#292524',
    secondaryColor: '#D97706',
  },
  {
    id: 'tg_leaf_crown',
    name: 'Autumn Leaf Crown',
    slot: 'head',
    holiday: 'thanksgiving',
    price: 145,
    rarity: 'Seasonal',
    description: 'Woven wreath of crimson maple and golden oak leaves.',
    primaryColor: '#EA580C',
    secondaryColor: '#F59E0B',
  },
  {
    id: 'tg_plaid_scarf',
    name: 'Cozy Plaid Scarf',
    slot: 'neck',
    holiday: 'thanksgiving',
    price: 105,
    rarity: 'Seasonal',
    description: 'Warm cinnamon-and-ochre knit scarf for crisp walks.',
    primaryColor: '#B45309',
    secondaryColor: '#FDE68A',
  },
  {
    id: 'tg_cornucopia',
    name: 'Mini Cornucopia',
    slot: 'prop',
    holiday: 'thanksgiving',
    price: 140,
    rarity: 'Seasonal',
    description: 'Woven horn overflowing with autumn gourds and gratitude.',
    primaryColor: '#92400E',
    secondaryColor: '#F59E0B',
  },
  {
    id: 'tg_leaves_aura',
    name: 'Falling Leaves Aura',
    slot: 'aura',
    holiday: 'thanksgiving',
    price: 220,
    rarity: 'Seasonal',
    description: 'Drifting amber and russet leaves encircling your hero.',
    primaryColor: '#F59E0B',
    secondaryColor: '#DC2626',
  },

  // ---- ST. PATRICK'S DAY ----
  {
    id: 'sp_leprechaun_hat',
    name: 'Leprechaun Hat',
    slot: 'head',
    holiday: 'st_patricks',
    price: 150,
    rarity: 'Seasonal',
    description: 'Tall emerald hat adorned with a bright gold buckle.',
    primaryColor: '#16A34A',
    secondaryColor: '#FACC15',
  },
  {
    id: 'sp_clover_shades',
    name: 'Clover Shades',
    slot: 'face',
    holiday: 'st_patricks',
    price: 115,
    rarity: 'Seasonal',
    description: 'Lucky shamrock-tinted frames for festive step days.',
    primaryColor: '#22C55E',
    secondaryColor: '#86EFAC',
  },
  {
    id: 'sp_shamrock_bow',
    name: 'Emerald Shamrock Bow',
    slot: 'neck',
    holiday: 'st_patricks',
    price: 95,
    rarity: 'Seasonal',
    description: 'Crisp kelly-green bowtie pinned with a lucky charm.',
    primaryColor: '#15803D',
    secondaryColor: '#FACC15',
  },
  {
    id: 'sp_gold_pot',
    name: "Pot o' Gold",
    slot: 'prop',
    holiday: 'st_patricks',
    price: 185,
    rarity: 'Seasonal',
    description: 'Cast-iron cauldron brimming with gleaming coins.',
    primaryColor: '#1F2937',
    secondaryColor: '#FACC15',
  },
  {
    id: 'sp_rainbow_aura',
    name: 'Lucky Rainbow Aura',
    slot: 'aura',
    holiday: 'st_patricks',
    price: 250,
    rarity: 'Seasonal',
    description: 'Luminous rainbow arc with fluttering emerald clovers.',
    primaryColor: '#22C55E',
    secondaryColor: '#FACC15',
  },

  // ---- EASTER ----
  {
    id: 'ea_bunny_ears',
    name: 'Plush Bunny Ears',
    slot: 'head',
    holiday: 'easter',
    price: 135,
    rarity: 'Seasonal',
    description: 'Playful upright ears lined in soft spring blush.',
    primaryColor: '#F8FAFC',
    secondaryColor: '#F472B6',
  },
  {
    id: 'ea_floral_crown',
    name: 'Spring Blossom Crown',
    slot: 'head',
    holiday: 'easter',
    price: 155,
    rarity: 'Seasonal',
    description: 'Delicate pastel daisies, tulips, and fresh mint leaves.',
    primaryColor: '#F472B6',
    secondaryColor: '#FDE047',
  },
  {
    id: 'ea_pastel_bow',
    name: 'Pastel Ribbon Bow',
    slot: 'neck',
    holiday: 'easter',
    price: 95,
    rarity: 'Seasonal',
    description: 'Soft lavender-and-buttercup silk bow.',
    primaryColor: '#C084FC',
    secondaryColor: '#FDE047',
  },
  {
    id: 'ea_egg_basket',
    name: 'Painted Egg Basket',
    slot: 'prop',
    holiday: 'easter',
    price: 130,
    rarity: 'Seasonal',
    description: 'Wicker basket filled with jewel-toned spring eggs.',
    primaryColor: '#D97706',
    secondaryColor: '#38BDF8',
  },
  {
    id: 'ea_meadow_aura',
    name: 'Meadow Bloom Aura',
    slot: 'aura',
    holiday: 'easter',
    price: 230,
    rarity: 'Seasonal',
    description: 'Floating pastel petals and sunlit morning glow.',
    primaryColor: '#F9A8D4',
    secondaryColor: '#A7F3D0',
  },

  // ---- HANUKKAH ----
  {
    id: 'han_star_kippah',
    name: 'Sapphire Star Cap',
    slot: 'head',
    holiday: 'hanukkah',
    price: 135,
    rarity: 'Seasonal',
    description: 'Deep cobalt knit cap embroidered with a bright silver star.',
    primaryColor: '#2563EB',
    secondaryColor: '#E0F2FE',
  },
  {
    id: 'han_star_shades',
    name: 'Silver Star Frames',
    slot: 'face',
    holiday: 'hanukkah',
    price: 115,
    rarity: 'Seasonal',
    description: 'Crisp blue-and-silver frames made for candlelight evenings.',
    primaryColor: '#38BDF8',
    secondaryColor: '#F8FAFC',
  },
  {
    id: 'han_sapphire_scarf',
    name: 'Azure Winter Scarf',
    slot: 'neck',
    holiday: 'hanukkah',
    price: 110,
    rarity: 'Seasonal',
    description: 'Cozy blue-and-white striped scarf for eight bright nights.',
    primaryColor: '#1D4ED8',
    secondaryColor: '#F8FAFC',
  },
  {
    id: 'han_menorah_prop',
    name: 'Golden Menorah',
    slot: 'prop',
    holiday: 'hanukkah',
    price: 165,
    rarity: 'Seasonal',
    description: 'Glowing pixel menorah shining brightly beside your hero.',
    primaryColor: '#FACC15',
    secondaryColor: '#38BDF8',
  },
  {
    id: 'han_lights_aura',
    name: 'Eight Lights Aura',
    slot: 'aura',
    holiday: 'hanukkah',
    price: 245,
    rarity: 'Seasonal',
    description: 'Shimmering cobalt sparks and warm golden candle motes.',
    primaryColor: '#38BDF8',
    secondaryColor: '#FEF08A',
  },

  // ---- LUNAR NEW YEAR ----
  {
    id: 'lny_dragon_crown',
    name: 'Dragon Festival Crown',
    slot: 'head',
    holiday: 'lunar_new_year',
    price: 180,
    rarity: 'Seasonal',
    description: 'Ceremonial crimson-and-gold dragon crest for good fortune.',
    primaryColor: '#DC2626',
    secondaryColor: '#FACC15',
  },
  {
    id: 'lny_gold_mask',
    name: 'Lantern Mask',
    slot: 'face',
    holiday: 'lunar_new_year',
    price: 125,
    rarity: 'Seasonal',
    description: 'Gilded festive mask accented with bright lacquer red.',
    primaryColor: '#FACC15',
    secondaryColor: '#DC2626',
  },
  {
    id: 'lny_silk_collar',
    name: 'Emperor Silk Collar',
    slot: 'neck',
    holiday: 'lunar_new_year',
    price: 130,
    rarity: 'Seasonal',
    description: 'Rich red silk mantle trimmed in gleaming gold thread.',
    primaryColor: '#B91C1C',
    secondaryColor: '#FDE047',
  },
  {
    id: 'lny_paper_lantern',
    name: 'Red Paper Lantern',
    slot: 'prop',
    holiday: 'lunar_new_year',
    price: 145,
    rarity: 'Seasonal',
    description: 'Warm glowing lantern bringing luck on every step.',
    primaryColor: '#EF4444',
    secondaryColor: '#FDE047',
  },
  {
    id: 'lny_lantern_aura',
    name: 'Golden Lantern Aura',
    slot: 'aura',
    holiday: 'lunar_new_year',
    price: 265,
    rarity: 'Seasonal',
    description: 'Rising crimson sparks and shimmering gold festival stars.',
    primaryColor: '#EF4444',
    secondaryColor: '#FACC15',
  },

  // ---- VALENTINE'S DAY ----
  {
    id: 'val_heart_bopper',
    name: 'Heart Bopper Band',
    slot: 'head',
    holiday: 'valentines',
    price: 130,
    rarity: 'Seasonal',
    description: 'Playful headband topped with twin ruby pixel hearts.',
    primaryColor: '#EC4899',
    secondaryColor: '#FBCFE8',
  },
  {
    id: 'val_heart_shades',
    name: 'Rosy Heart Shades',
    slot: 'face',
    holiday: 'valentines',
    price: 120,
    rarity: 'Seasonal',
    description: 'Sweet tinted heart-shaped shades for daily walk dates.',
    primaryColor: '#F43F5E',
    secondaryColor: '#FCE7F3',
  },
  {
    id: 'val_cupid_bow',
    name: 'Velvet Cupid Bow',
    slot: 'neck',
    holiday: 'valentines',
    price: 100,
    rarity: 'Seasonal',
    description: 'Plush rose-pink bowtie pinned with a golden heart charm.',
    primaryColor: '#DB2777',
    secondaryColor: '#FACC15',
  },
  {
    id: 'val_bouquet',
    name: 'Pixel Rose Bouquet',
    slot: 'prop',
    holiday: 'valentines',
    price: 140,
    rarity: 'Seasonal',
    description: 'Freshly wrapped bouquet of crimson roses and greenery.',
    primaryColor: '#E11D48',
    secondaryColor: '#22C55E',
  },
  {
    id: 'val_hearts_aura',
    name: 'Floating Hearts Aura',
    slot: 'aura',
    holiday: 'valentines',
    price: 240,
    rarity: 'Seasonal',
    description: 'Drifting pink and ruby hearts with a soft blush glow.',
    primaryColor: '#EC4899',
    secondaryColor: '#FDA4AF',
  },

  // ---- EARTH DAY ----
  {
    id: 'ed_sprout_crown',
    name: 'Canopy Sprout Hat',
    slot: 'head',
    holiday: 'earth_day',
    price: 130,
    rarity: 'Seasonal',
    description: 'Mossy woodland cap topped with a fresh green sprout.',
    primaryColor: '#10B981',
    secondaryColor: '#86EFAC',
  },
  {
    id: 'ed_eco_goggles',
    name: 'Solar Eco Goggles',
    slot: 'face',
    holiday: 'earth_day',
    price: 115,
    rarity: 'Seasonal',
    description: 'Nature-trail goggles tinted in crisp emerald and sky.',
    primaryColor: '#059669',
    secondaryColor: '#38BDF8',
  },
  {
    id: 'ed_moss_cape',
    name: 'Botanist Leaf Cape',
    slot: 'neck',
    holiday: 'earth_day',
    price: 145,
    rarity: 'Seasonal',
    description: 'Woven green leaf cloak celebrating thriving ecosystems.',
    primaryColor: '#16A34A',
    secondaryColor: '#A3E635',
  },
  {
    id: 'ed_sapling',
    name: 'Potted Sapling',
    slot: 'prop',
    holiday: 'earth_day',
    price: 120,
    rarity: 'Seasonal',
    description: 'Little terracotta pot sprouting a healthy baby tree.',
    primaryColor: '#D97706',
    secondaryColor: '#22C55E',
  },
  {
    id: 'ed_bloom_aura',
    name: 'Eco Breeze Aura',
    slot: 'aura',
    holiday: 'earth_day',
    price: 235,
    rarity: 'Seasonal',
    description: 'Fresh mint leaves and sunlit pollen drifting around you.',
    primaryColor: '#10B981',
    secondaryColor: '#38BDF8',
  },

  // ---- CINCO DE MAYO ----
  {
    id: 'cm_sombrero',
    name: 'Fiesta Sombrero',
    slot: 'head',
    holiday: 'cinco_de_mayo',
    price: 155,
    rarity: 'Seasonal',
    description: 'Wide-brimmed straw sombrero trimmed in vibrant fiesta stripes.',
    primaryColor: '#F59E0B',
    secondaryColor: '#EF4444',
  },
  {
    id: 'cm_fiesta_shades',
    name: 'Confetti Shades',
    slot: 'face',
    holiday: 'cinco_de_mayo',
    price: 115,
    rarity: 'Seasonal',
    description: 'Bright teal-and-coral shades for sunny celebrations.',
    primaryColor: '#14B8A6',
    secondaryColor: '#F97316',
  },
  {
    id: 'cm_serape_scarf',
    name: 'Serape Scarf',
    slot: 'neck',
    holiday: 'cinco_de_mayo',
    price: 120,
    rarity: 'Seasonal',
    description: 'Woven striped scarf bursting with turquoise, gold, and red.',
    primaryColor: '#0D9488',
    secondaryColor: '#FACC15',
  },
  {
    id: 'cm_maraca',
    name: 'Painted Maraca',
    slot: 'prop',
    holiday: 'cinco_de_mayo',
    price: 110,
    rarity: 'Seasonal',
    description: 'Bright rhythm shaker ready to celebrate every goal.',
    primaryColor: '#F97316',
    secondaryColor: '#2EE58B',
  },
  {
    id: 'cm_papel_aura',
    name: 'Papel Picado Aura',
    slot: 'aura',
    holiday: 'cinco_de_mayo',
    price: 240,
    rarity: 'Seasonal',
    description: 'Colorful festive banners and confetti sparkles overhead.',
    primaryColor: '#14B8A6',
    secondaryColor: '#EC4899',
  },

  // ---- 4TH OF JULY ----
  {
    id: 'jul_star_hat',
    name: 'Star-Spangled Top Hat',
    slot: 'head',
    holiday: 'fourth_of_july',
    price: 160,
    rarity: 'Seasonal',
    description: 'Tall striped celebration hat ringed with bright stars.',
    primaryColor: '#1D4ED8',
    secondaryColor: '#EF4444',
  },
  {
    id: 'jul_aviator_shades',
    name: 'Patriot Star Shades',
    slot: 'face',
    holiday: 'fourth_of_july',
    price: 115,
    rarity: 'Seasonal',
    description: 'Classic summer lenses with bold blue and crimson trim.',
    primaryColor: '#3B82F6',
    secondaryColor: '#EF4444',
  },
  {
    id: 'jul_ribbon_tie',
    name: 'Tri-Color Bow Tie',
    slot: 'neck',
    holiday: 'fourth_of_july',
    price: 95,
    rarity: 'Seasonal',
    description: 'Crisp red, white, and blue silk bow tie.',
    primaryColor: '#DC2626',
    secondaryColor: '#2563EB',
  },
  {
    id: 'jul_rocket_pop',
    name: 'Summer Rocket Pop',
    slot: 'prop',
    holiday: 'fourth_of_july',
    price: 115,
    rarity: 'Seasonal',
    description: 'Icy tri-color pop for hot backyard cookout walks.',
    primaryColor: '#EF4444',
    secondaryColor: '#3B82F6',
  },
  {
    id: 'jul_burst_aura',
    name: 'Starburst Aura',
    slot: 'aura',
    holiday: 'fourth_of_july',
    price: 255,
    rarity: 'Seasonal',
    description: 'Electric red, white, and cobalt firework sparks.',
    primaryColor: '#3B82F6',
    secondaryColor: '#EF4444',
  },

  // ---- SUMMER FESTIVAL ----
  {
    id: 'sum_sun_hat',
    name: 'Breezy Sun Hat',
    slot: 'head',
    holiday: 'summer_solstice',
    price: 135,
    rarity: 'Seasonal',
    description: 'Golden woven beach hat tied with a turquoise ribbon.',
    primaryColor: '#FDE047',
    secondaryColor: '#06B6D4',
  },
  {
    id: 'sum_ocean_shades',
    name: 'Coral Reef Shades',
    slot: 'face',
    holiday: 'summer_solstice',
    price: 110,
    rarity: 'Seasonal',
    description: 'Sun-ready cyan shades built for boardwalk step streaks.',
    primaryColor: '#06B6D4',
    secondaryColor: '#F97316',
  },
  {
    id: 'sum_flower_lei',
    name: 'Hibiscus Flower Lei',
    slot: 'neck',
    holiday: 'summer_solstice',
    price: 105,
    rarity: 'Seasonal',
    description: 'Lush tropical garland woven with bright coral blooms.',
    primaryColor: '#FB7185',
    secondaryColor: '#FDE047',
  },
  {
    id: 'sum_surfboard',
    name: 'Mini Pixel Surfboard',
    slot: 'prop',
    holiday: 'summer_solstice',
    price: 155,
    rarity: 'Seasonal',
    description: 'Glossy ocean-blue board with a sunny racing stripe.',
    primaryColor: '#0EA5E9',
    secondaryColor: '#FDE047',
  },
  {
    id: 'sum_sunbeam_aura',
    name: 'Golden Sunbeam Aura',
    slot: 'aura',
    holiday: 'summer_solstice',
    price: 250,
    rarity: 'Seasonal',
    description: 'Warm sunlit rays and breezy golden sand sparkles.',
    primaryColor: '#FACC15',
    secondaryColor: '#38BDF8',
  },

  // ---- DIWALI ----
  {
    id: 'diw_royal_turban',
    name: 'Jeweled Festival Turban',
    slot: 'head',
    holiday: 'diwali',
    price: 175,
    rarity: 'Seasonal',
    description: 'Regal magenta-and-gold silk turban crowned with a bright gem.',
    primaryColor: '#C026D3',
    secondaryColor: '#FACC15',
  },
  {
    id: 'diw_kajal_glint',
    name: 'Radiant Star Visor',
    slot: 'face',
    holiday: 'diwali',
    price: 120,
    rarity: 'Seasonal',
    description: 'Golden brow jewel and warm celebratory frames.',
    primaryColor: '#FACC15',
    secondaryColor: '#E879F9',
  },
  {
    id: 'diw_gold_shawl',
    name: 'Marigold Silk Stole',
    slot: 'neck',
    holiday: 'diwali',
    price: 125,
    rarity: 'Seasonal',
    description: 'Vibrant saffron-and-violet draped shawl with gold fringe.',
    primaryColor: '#F59E0B',
    secondaryColor: '#A21CAF',
  },
  {
    id: 'diw_diya_lamp',
    name: 'Glowing Diya Lamp',
    slot: 'prop',
    holiday: 'diwali',
    price: 150,
    rarity: 'Seasonal',
    description: 'Traditional clay oil lamp glowing with a serene flame.',
    primaryColor: '#D97706',
    secondaryColor: '#FEF08A',
  },
  {
    id: 'diw_rangoli_aura',
    name: 'Rangoli Lights Aura',
    slot: 'aura',
    holiday: 'diwali',
    price: 265,
    rarity: 'Seasonal',
    description: 'Luminous marigold, magenta, and golden festival sparkles.',
    primaryColor: '#E879F9',
    secondaryColor: '#FACC15',
  },
];

export function getAccessoryById(id: string | undefined): AccessoryItem | undefined {
  if (!id) return undefined;
  return ACCESSORIES.find((a) => a.id === id);
}
