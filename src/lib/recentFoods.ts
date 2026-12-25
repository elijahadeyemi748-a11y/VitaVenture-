import { NormalizedFoodResult } from '../types/app';

const RECENT_FOODS_KEY = 'vitaventure_recent_foods_v1';
const MAX_RECENT = 15;

export function getRecentFoods(sourceFilter?: 'barcode' | 'all'): NormalizedFoodResult[] {
  try {
    const raw = localStorage.getItem(RECENT_FOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (x): x is NormalizedFoodResult => Boolean(x && typeof x.name === 'string' && typeof x.calories === 'number')
    );
    if (sourceFilter === 'barcode') {
      return valid.filter((x) => x.source === 'barcode' || Boolean(x.barcode));
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveRecentFood(item: NormalizedFoodResult): void {
  try {
    const existing = getRecentFoods('all');
    const key = item.barcode
      ? `bc:${item.barcode}`
      : `${item.name.toLowerCase().trim()}:${(item.brand || '').toLowerCase().trim()}`;
    const next = [
      item,
      ...existing.filter((x) => {
        const xKey = x.barcode
          ? `bc:${x.barcode}`
          : `${x.name.toLowerCase().trim()}:${(x.brand || '').toLowerCase().trim()}`;
        return xKey !== key;
      }),
    ].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_FOODS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}
