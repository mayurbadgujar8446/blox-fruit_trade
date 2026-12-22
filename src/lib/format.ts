import type { BloxItem, StockFruit } from './types';

export const RARITY_RANK: Record<string, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  legendary: 3,
  mythical: 4,
  limited: 5,
  gamepass: 5,
};

/** Brand-aligned rarity styling using the user's palette */
export const RARITY_HEX: Record<string, string> = {
  common: '#9CA49C',
  uncommon: '#90A463',
  rare: '#C49884',
  legendary: '#A1991C',
  mythical: '#7C3424',
  limited: '#83882F',
  gamepass: '#A1991C',
};

export const NOTABLE_MIN_VALUE = 1_000_000;
export const ULTIMATE_MIN_VALUE = 10_000_000;

export const FRUIT_EMOJIS: Record<string, string> = {
  rocket: '🚀',
  spin: '🌀',
  chop: '🔪',
  spring: '🌱',
  bomb: '💣',
  smoke: '💨',
  spike: '🌵',
  flame: '🔥',
  falcon: '🦅',
  ice: '🧊',
  sand: '🏝️',
  dark: '🌑',
  diamond: '💎',
  light: '💡',
  rubber: '🧽',
  barrier: '🛡️',
  magma: '🌋',
  ghost: '👻',
  quake: '🌊',
  buddha: '🧘',
  love: '❤️',
  spider: '🕷️',
  sound: '🔊',
  phoenix: '🔆',
  portal: '🚪',
  lightning: '🌩️',
  rumble: '⚡',
  pain: '😖',
  blizzard: '❄️',
  shadow: '🌘',
  venom: '☠️',
  control: '🎛️',
  spirit: '✨',
  dragon: '🐉',
  'west dragon': '🐉',
  'east dragon': '🐉',
  leopard: '🐆',
  kitsune: '🦊',
  't-rex': '🦖',
  mammoth: '🦣',
  yeti: '🐻‍❄️',
  tiger: '🐯',
  gas: '♨️',
  creation: '🎨',
  werewolf: '🐺',
  blade: '⚔️',
  magnet: '🧲',
  eagle: '🪶',
  gravity: '🪐',
  dough: '🍩',
};

export function rarityColor(rarity: string | null | undefined): string {
  return RARITY_HEX[String(rarity ?? '').toLowerCase()] ?? '#9CA49C';
}

export function rarityRank(rarity: string | null | undefined): number {
  return RARITY_RANK[String(rarity ?? '').toLowerCase()] ?? -1;
}

export function fruitEmoji(name: string | null | undefined): string {
  const key = String(name ?? '').toLowerCase().trim();
  if (FRUIT_EMOJIS[key]) return FRUIT_EMOJIS[key];
  for (const [fruit, emoji] of Object.entries(FRUIT_EMOJIS)) {
    if (key.includes(fruit)) return emoji;
  }
  return '🍎';
}

export function trendMeta(trend: string | null | undefined): {
  label: string;
  symbol: string;
  color: string;
} {
  const t = String(trend ?? '').toLowerCase();
  switch (t) {
    case 'overpaid':
    case 'rising':
      return { label: t === 'rising' ? 'Rising' : 'Overpaid', symbol: '▲', color: 'var(--trend-up)' };
    case 'underpaid':
    case 'dropping':
      return { label: t === 'dropping' ? 'Dropping' : 'Underpaid', symbol: '▼', color: 'var(--trend-down)' };
    case 'stable':
      return { label: 'Stable', symbol: '●', color: 'var(--trend-stable)' };
    default:
      return { label: trend && trend !== 'N/A' ? String(trend) : 'Neutral', symbol: '—', color: 'var(--text-muted)' };
  }
}

/** 600000000 -> "600M", 5490000000 -> "5.49B", null -> "N/A" */
export function compactValue(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'N/A';
  const num = Number(n);
  if (num < 0) return 'N/A';
  const units: [number, string][] = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (num >= size) {
      const v = num / size;
      const s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
      return s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + suffix;
    }
  }
  return String(num);
}

/** 8000000 -> "8,000,000" */
export function withCommas(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'N/A';
  return Number(n).toLocaleString('en-US');
}

export function demandLabel(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'N/A';
  return `${n}/10`;
}

export function notableFruits(fruits: StockFruit[]): StockFruit[] {
  return (fruits ?? []).filter(
    (f) => rarityRank(f.rarity) >= 3 || (f.value?.regular ?? 0) >= NOTABLE_MIN_VALUE,
  );
}

export function ultimateFruits(fruits: StockFruit[]): StockFruit[] {
  return (fruits ?? []).filter(
    (f) => rarityRank(f.rarity) >= 4 || (f.value?.regular ?? 0) >= ULTIMATE_MIN_VALUE,
  );
}

export function bestFruit(fruits: StockFruit[]): StockFruit | null {
  if (!fruits?.length) return null;
  return fruits.reduce((best, f) => {
    const diff = rarityRank(f.rarity) - rarityRank(best.rarity);
    if (diff > 0) return f;
    if (diff === 0 && (f.value?.regular ?? -1) > (best.value?.regular ?? -1)) return f;
    return best;
  });
}

export function slugify(name: string): string {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-');
}

export function normalizeQuery(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '');
}

export function itemEffectiveValue(item: BloxItem, kind: 'regular' | 'permanent'): number {
  return (kind === 'permanent' ? item.value.permanent : item.value.regular) ?? 0;
}

export function formatCountdown(targetMs: number | null, nowMs: number): string {
  if (!targetMs) return '--:--:--';
  const diff = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function timeAgo(isoOrMs: string | number): string {
  const ts = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ts)) return '';
  const secs = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
