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

function makeSlot(itemId: string, quantity = 1, kind: 'regular' | 'permanent' = 'regular') {
  const item = FALLBACK_ITEMS.find((i) => i.id === itemId);
  const unitValue =
    (kind === 'permanent' ? item?.value.permanent : item?.value.regular) ?? 0;
  return {
    itemId,
    name: item?.name ?? itemId,
    kind,
    quantity,
    unitValue,
    image: item?.image ?? null,
    rarity: item?.rarity ?? 'Common',
  };
}

const seed1Offer = [makeSlot('kitsune', 1)];
const seed1Want = [makeSlot('yeti', 1), makeSlot('gas', 1), makeSlot('dark-blade', 1)];
const seed2Offer = [makeSlot('fruit-notifier', 1)];
const seed2Want = [makeSlot('east-dragon', 1), makeSlot('2x-mastery', 1)];

export const STARTER_LISTINGS: TradeListing[] = [
  {
    id: 'seed-1',
    traderName: 'KitsuneHunter',
    contact: '@kitsunehunter (Discord)',
    note: 'Looking for fast Sea 2 trade, DM me your Roblox user.',
    offering: seed1Offer,
    lookingFor: seed1Want,
    offeringTotal: seed1Offer.reduce((s, x) => s + x.unitValue * x.quantity, 0),
    lookingForTotal: seed1Want.reduce((s, x) => s + x.unitValue * x.quantity, 0),
    verdict: 'Big W',
    diffPercent: 87.3,
    status: 'open',
    createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    votes: { w: 4, f: 9, l: 1 },
  },
  {
    id: 'seed-2',
    traderName: 'Sea3Merchant',
    contact: 'Roblox: Sea3Merchant',
    note: 'Trading Fruit Notifier for East Dragon + small add.',
    offering: seed2Offer,
    lookingFor: seed2Want,
    offeringTotal: seed2Offer.reduce((s, x) => s + x.unitValue * x.quantity, 0),
    lookingForTotal: seed2Want.reduce((s, x) => s + x.unitValue * x.quantity, 0),
    verdict: 'okey-okey',
    diffPercent: 2.2,
    status: 'open',
    createdAt: new Date(Date.now() - 62 * 60 * 1000).toISOString(),
    votes: { w: 2, f: 6, l: 2 },
  },
];
