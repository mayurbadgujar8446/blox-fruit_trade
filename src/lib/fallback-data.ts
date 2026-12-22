import catalogJson from './catalog.json';
import type { BloxItem, StockFruit, StockSnapshot, TradeListing } from './types';

/**
 * Full 93-item Blox Fruits catalog snapshot (all 43 Fruits, 41 Skins/Limiteds,
 * and 9 Gamepasses) synced from bloxfruitsvalues.com with official WebP images.
 * Values can be edited anytime via the Admin Panel or refreshed via live proxy.
 */
export const FALLBACK_ITEMS: BloxItem[] = catalogJson as BloxItem[];

function itemToStockFruit(item: BloxItem): StockFruit {
  return {
    name: item.name,
    image: item.image,
    rarity: item.rarity,
    fruitType: item.type,
    beliPrice: item.beliPrice,
    robuxPrice: item.robuxPrice,
    value: item.value,
    demand: item.demand,
    trend: item.trend,
    bestUsedFor: item.bestUsedFor,
    valueUrl: item.valueUrl,
  };
}

export function buildFallbackStock(
  items: BloxItem[] = FALLBACK_ITEMS,
  warning?: string,
): StockSnapshot {
  const byName = new Map(items.map((i) => [i.name.toLowerCase(), i]));
  const pick = (names: string[]) =>
    names
      .map((n) => byName.get(n.toLowerCase()))
      .filter((x): x is BloxItem => Boolean(x))
      .map(itemToStockFruit);

  const now = Date.now();
  const fourH = 4 * 60 * 60 * 1000;
  const twoH = 2 * 60 * 60 * 1000;

  return {
    normal: {
      startedAt: Math.floor(now / fourH) * fourH,
      resetsAt: (Math.floor(now / fourH) + 1) * fourH,
      periodMs: fourH,
      fruits: pick(['Rocket', 'Spin', 'Blade', 'Flame', 'Ice', 'Light', 'Buddha']),
    },
    mirage: {
      startedAt: Math.floor(now / twoH) * twoH,
      resetsAt: (Math.floor(now / twoH) + 1) * twoH,
      periodMs: twoH,
      fruits: pick(['Rocket', 'Ice', 'Magma', 'Lightning', 'Dough', 'Portal']),
    },
    fetchedAt: now,
    stale: false,
    source: 'fallback',
    warning: warning ?? 'Showing fallback snapshot because upstream could not be reached.',
  };
}

export const STARTER_LISTINGS: TradeListing[] = [];
