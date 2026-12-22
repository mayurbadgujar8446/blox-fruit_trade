import { FALLBACK_ITEMS, buildFallbackStock } from './fallback-data';
import { slugify } from './format';
import { loadStoreAsync } from './store';
import type {
  BloxItem,
  ItemCategory,
  ItemOverride,
  StockFruit,
  StockSide,
  StockSnapshot,
  ValuesResponse,
} from './types';

/**
 * Upstream proxy client supporting bloxfruitsvalues.com's current SSR format:
 * - Values: scrapes /values/fruits, /values/gamepasses, /values/skins and merges
 *   fresh live prices/trends/demands/images onto the full 93-item catalog.
 * - Stock:  scrapes /stock dealer `rotations[]` / `items[]` live snapshot.
 * Falls back cleanly to cache or the full 93-item local snapshot if blocked.
 */

const SITE_BASE = (process.env.UPSTREAM_BASE_URL || 'https://bloxfruitsvalues.com').replace(/\/+$/, '');

const VALUES_TTL_MS = Number(process.env.VALUES_CACHE_TTL_MS) || 10 * 60 * 1000;
const STOCK_TTL_MS = Number(process.env.STOCK_CACHE_TTL_MS) || 20 * 1000;
const REQUEST_TIMEOUT_MS = 12_000;

const REQUEST_HEADERS: HeadersInit = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.9',
};

function flightText(html: string): string {
  let out = '';
  const regex = /self\.__next_f\.push\(([\s\S]*?)\)<\/script>/g;
  for (const match of html.matchAll(regex)) {
    try {
      const parsed = JSON.parse(match[1]);
      if (Array.isArray(parsed) && typeof parsed[1] === 'string') {
        out += parsed[1];
      }
    } catch {
      // Ignore malformed RSC chunk
    }
  }
  return out;
}

function extractBalanced(text: string, startIdx: number, openCh: string, closeCh: string): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIdx; i < text.length; i++) {
    const c = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (c === '\\') {
      escaped = true;
      continue;
    }
    if (c === '"') inString = !inString;
    if (inString) continue;
    if (c === openCh) depth++;
    else if (c === closeCh) {
      depth--;
      if (depth === 0) return text.slice(startIdx, i + 1);
    }
  }
  return null;
}

function parseCompact(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const s = String(val).trim().replace(/,/g, '');
  if (!s || /owner\s*choice|o\/c|n\/a|none|unpriced/i.test(s)) return null;
  const m = s.match(/^([\d.]+)\s*([KMBT])?$/i);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return null;
  const unit = (m[2] || '').toUpperCase();
  const mult = unit === 'T' ? 1e12 : unit === 'B' ? 1e9 : unit === 'M' ? 1e6 : unit === 'K' ? 1e3 : 1;
  return Math.round(num * mult);
}

function normalizeTrend(raw: unknown): string {
  const t = String(raw ?? '').trim().toLowerCase();
  if (!t || t === 'n/a') return 'stable';
  if (t.includes('overpaid') || t.includes('doing well')) return 'overpaid';
  if (t.includes('rising') || t.includes('up')) return 'rising';
  if (t.includes('underpaid')) return 'underpaid';
  if (t.includes('drop') || t.includes('declin') || t.includes('down')) return 'dropping';
  if (t.includes('stable') || t.includes('fluctuat')) return 'stable';
  return t;
}

function mapCategory(rawCat: unknown, fallback: ItemCategory): ItemCategory {
  const c = String(rawCat ?? '').toLowerCase();
  if (c.includes('gamepass')) return 'Gamepasses';
  if (c.includes('skin')) return 'Skins';
  if (c.includes('limited')) return 'Limiteds';
  if (c.includes('fruit')) return 'Fruits';
  return fallback;
}

interface RawBulkFact {
  label?: string;
  figure?: string;
}

interface RawBulkItem {
  name: string;
  href?: string;
  image?: string | null;
  value?: string | number | null;
  demand?: number | null;
  rarity?: { text?: string };
  trend?: { text?: string };
  facts?: RawBulkFact[];
  source?: { updatedAt?: string };
  faces?: {
    Permanent?: {
      value?: string | number | null;
      demand?: number | null;
      trend?: { text?: string };
      facts?: RawBulkFact[];
      picture?: string | null;
    };
  };
}

function factStr(facts: RawBulkFact[] | undefined, label: string): string | null {
  const found = (facts ?? []).find((f) => String(f?.label ?? '').toLowerCase() === label.toLowerCase());
  return found?.figure ? String(found.figure) : null;
}

function factNum(facts: RawBulkFact[] | undefined, label: string): number | null {
  const str = factStr(facts, label);
  if (!str) return null;
  const num = Number(str.replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) ? num : null;
}

function parseCategoryPage(html: string, fallbackCat: ItemCategory): BloxItem[] {
  const fb = flightText(html);
  const idx = fb.indexOf('"pictureRead"');
  if (idx === -1) return [];
  const arrIdx = fb.lastIndexOf('"items":[', idx);
  if (arrIdx === -1) return [];
  const rawArr = extractBalanced(fb, arrIdx + 8, '[', ']');
  if (!rawArr) return [];

  let parsed: RawBulkItem[];
  try {
    parsed = JSON.parse(rawArr) as RawBulkItem[];
  } catch {
    return [];
  }

  return parsed.map((raw) => {
    const slug = raw.href ? raw.href.split('/').pop() || slugify(raw.name) : slugify(raw.name);
    const category = mapCategory(factStr(raw.facts, 'Category'), fallbackCat);
    const perm = raw.faces?.Permanent;
    const imgKey = raw.image || perm?.picture || null;
    return {
      id: slug,
      name: raw.name,
      category,
      rarity: raw.rarity?.text ?? (category === 'Gamepasses' ? 'Gamepass' : 'Limited'),
      image: imgKey ? `${SITE_BASE}/media/${imgKey}?w=512&format=webp&v=unmarked-v1` : null,
      tradeable: true,
      type: factStr(raw.facts, 'Type') ?? category.slice(0, -1),
      value: {
        regular: parseCompact(raw.value),
        permanent: perm ? parseCompact(perm.value) : null,
      },
      demand: {
        regular: typeof raw.demand === 'number' ? raw.demand : null,
        permanent: typeof perm?.demand === 'number' ? perm.demand : null,
      },
      trend: {
        regular: normalizeTrend(raw.trend?.text),
        permanent: perm ? normalizeTrend(perm.trend?.text) : null,
      },
      beliPrice: factNum(raw.facts, 'Beli Price'),
      robuxPrice: factNum(raw.facts, 'Robux Price') ?? factNum(perm?.facts, 'Robux Price'),
      bestUsedFor: null,
      updatedAt: raw.source?.updatedAt ?? new Date().toISOString(),
      valueUrl: `${SITE_BASE}/bloxfruits/items/${slug}`,
    };
  });
}

function applyOverrides(
  baseItems: BloxItem[],
  overrides: Record<string, ItemOverride>,
  includeHidden: boolean,
): BloxItem[] {
  const map = new Map<string, BloxItem>();
  for (const item of baseItems) {
    map.set(item.id, item);
  }

  for (const ov of Object.values(overrides)) {
    const existing = map.get(ov.id);
    if (existing) {
      map.set(ov.id, {
        ...existing,
        name: ov.name ?? existing.name,
        category: ov.category ?? existing.category,
        rarity: ov.rarity ?? existing.rarity,
        image: ov.image !== undefined ? ov.image : existing.image,
        tradeable: ov.tradeable !== undefined ? ov.tradeable : existing.tradeable,
        type: ov.type !== undefined ? ov.type : existing.type,
        value: {
          regular: ov.value?.regular !== undefined ? ov.value.regular : existing.value.regular,
          permanent: ov.value?.permanent !== undefined ? ov.value.permanent : existing.value.permanent,
        },
        demand: {
          regular: ov.demand?.regular !== undefined ? ov.demand.regular : existing.demand.regular,
          permanent: ov.demand?.permanent !== undefined ? ov.demand.permanent : existing.demand.permanent,
        },
        trend: {
          regular: ov.trend?.regular !== undefined ? ov.trend.regular : existing.trend.regular,
          permanent: ov.trend?.permanent !== undefined ? ov.trend.permanent : existing.trend.permanent,
        },
        beliPrice: ov.beliPrice !== undefined ? ov.beliPrice : existing.beliPrice,
        robuxPrice: ov.robuxPrice !== undefined ? ov.robuxPrice : existing.robuxPrice,
        bestUsedFor: ov.bestUsedFor !== undefined ? ov.bestUsedFor : existing.bestUsedFor,
        updatedAt: ov.updatedAt,
        isOverridden: true,
        hidden: ov.hidden ?? false,
      });
    } else if (ov.isCustom && ov.name) {
      map.set(ov.id, {
        id: ov.id,
        name: ov.name,
        category: ov.category ?? 'Fruits',
        rarity: ov.rarity ?? 'Common',
        image: ov.image ?? null,
        tradeable: ov.tradeable ?? true,
        type: ov.type ?? null,
        value: {
          regular: ov.value?.regular ?? 0,
          permanent: ov.value?.permanent ?? null,
        },
        demand: {
          regular: ov.demand?.regular ?? 5,
          permanent: ov.demand?.permanent ?? null,
        },
        trend: {
          regular: ov.trend?.regular ?? 'stable',
          permanent: ov.trend?.permanent ?? null,
        },
        beliPrice: ov.beliPrice ?? null,
        robuxPrice: ov.robuxPrice ?? null,
        bestUsedFor: ov.bestUsedFor ?? null,
        updatedAt: ov.updatedAt,
        valueUrl: null,
        isOverridden: true,
        hidden: ov.hidden ?? false,
      });
    }
  }

  const merged = Array.from(map.values());
  return includeHidden ? merged : merged.filter((i) => !i.hidden);
}

/* ── Values Proxy + Cache ──────────────────────────────────────────────── */

const valuesCache: { items: BloxItem[] | null; at: number; inflight: Promise<BloxItem[]> | null } = {
  items: null,
  at: 0,
  inflight: null,
};

export async function getValues({
  force = false,
  includeHidden = false,
}: { force?: boolean; includeHidden?: boolean } = {}): Promise<ValuesResponse> {
  const store = await loadStoreAsync();
  let rawItems: BloxItem[];
  let source: ValuesResponse['source'] = 'fallback';
  let fetchedAt = valuesCache.at || Date.now();
  let warning: string | undefined;

  if (!store.settings.proxyEnabled) {
    rawItems = FALLBACK_ITEMS;
    source = 'manual';
    warning = 'Live proxy is disabled in Admin Settings.';
  } else if (!force && valuesCache.items && Date.now() - valuesCache.at < VALUES_TTL_MS) {
    rawItems = valuesCache.items;
    source = 'cache';
    fetchedAt = valuesCache.at;
  } else {
    try {
      if (!valuesCache.inflight) {
        valuesCache.inflight = (async () => {
          const pages: [string, ItemCategory][] = [
            [`${SITE_BASE}/values/fruits`, 'Fruits'],
            [`${SITE_BASE}/values/gamepasses`, 'Gamepasses'],
            [`${SITE_BASE}/values/skins`, 'Skins'],
          ];
          const results = await Promise.all(
            pages.map(async ([url, cat]) => {
              const res = await fetch(url, {
                headers: REQUEST_HEADERS,
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                cache: 'no-store',
              });
              if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
              return parseCategoryPage(await res.text(), cat);
            }),
          );
          const freshFlat = results.flat();
          if (!freshFlat.length) {
            throw new Error('Could not parse live items from upstream pages');
          }

          // Start from full 93-item base catalog so items beyond page 1 remain present
          // and fast local model images (/images/items/*.webp) are always preserved
          const merged = new Map<string, BloxItem>(FALLBACK_ITEMS.map((i) => [i.id, i]));
          for (const item of freshFlat) {
            const existing = merged.get(item.id);
            const resolvedImage =
              existing?.image?.startsWith('/images/')
                ? existing.image
                : item.image?.startsWith('https://bloxfruitsvalues.com/media/')
                  ? `/api/image?url=${encodeURIComponent(item.image)}`
                  : item.image ?? existing?.image ?? null;
            merged.set(item.id, {
              ...existing,
              ...item,
              bestUsedFor: item.bestUsedFor ?? existing?.bestUsedFor ?? null,
              image: resolvedImage,
            });
          }
          const list = Array.from(merged.values());
          valuesCache.items = list;
          valuesCache.at = Date.now();
          return list;
        })();
      }
      rawItems = await valuesCache.inflight;
      source = 'live';
      fetchedAt = valuesCache.at;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upstream fetch failed';
      if (valuesCache.items) {
        rawItems = valuesCache.items;
        source = 'cache';
        fetchedAt = valuesCache.at;
        warning = `Using cached values (${msg})`;
      } else {
        rawItems = FALLBACK_ITEMS;
        source = 'fallback';
        fetchedAt = Date.now();
        warning = `Showing full 93-item local snapshot (${msg})`;
      }
    } finally {
      valuesCache.inflight = null;
    }
  }

  return {
    items: applyOverrides(rawItems, store.overrides, includeHidden),
    source,
    fetchedAt,
    warning,
    announcement: store.settings.announcement || undefined,
  };
}

/* ── Stock Proxy (new rotations[] / items[] schema) ────────────────────── */

const stockCache: {
  snapshot: Omit<StockSnapshot, 'source' | 'warning'> | null;
  at: number;
  inflight: Promise<Omit<StockSnapshot, 'source' | 'warning'>> | null;
} = { snapshot: null, at: 0, inflight: null };

interface RawStockEntry {
  name?: string;
  price?: { amount?: string | number | null };
}

interface RawDealerRotation {
  startsAt?: string;
  endsAt?: string;
  items?: RawStockEntry[];
}

interface RawDealerBlock {
  name?: string;
  everyMinutes?: number;
  current?: { startsAt?: string; endsAt?: string };
  items?: RawStockEntry[];
  rotations?: RawDealerRotation[];
}

function parseDealerSide(
  fb: string,
  marker: string,
  periodFallbackMs: number,
  byName: Map<string, BloxItem>,
): StockSide | null {
  const idx = fb.indexOf(marker);
  if (idx === -1) return null;
  const objStart = fb.lastIndexOf('{', idx);
  if (objStart === -1) return null;
  const raw = extractBalanced(fb, objStart, '{', '}');
  if (!raw) return null;

  let block: RawDealerBlock;
  try {
    block = JSON.parse(raw) as RawDealerBlock;
  } catch {
    return null;
  }

  const activeItems =
    block.items && block.items.length > 0
      ? block.items
      : (block.rotations ?? [])
          .filter((r) => Array.isArray(r.items) && r.items.length > 0)
          .slice(-1)[0]?.items ?? [];

  if (!activeItems.length) return null;

  const fruits: StockFruit[] = activeItems
    .filter((f) => Boolean(f.name))
    .map((f) => {
      const name = String(f.name);
      const matched = byName.get(name.toLowerCase());
      const beliRaw = f.price?.amount !== undefined && f.price?.amount !== null ? Number(f.price.amount) : null;
      return {
        name,
        image: matched?.image ?? null,
        rarity: matched?.rarity ?? 'Common',
        fruitType: matched?.type ?? 'Fruit',
        beliPrice: Number.isFinite(beliRaw) ? beliRaw : matched?.beliPrice ?? null,
        robuxPrice: matched?.robuxPrice ?? null,
        value: matched?.value ?? { regular: null, permanent: null },
        demand: matched?.demand ?? { regular: null, permanent: null },
        trend: matched?.trend ?? { regular: 'stable', permanent: null },
        bestUsedFor: matched?.bestUsedFor ?? null,
        valueUrl: matched?.valueUrl ?? null,
      };
    });

  const periodMs = block.everyMinutes ? block.everyMinutes * 60 * 1000 : periodFallbackMs;
  const now = Date.now();
  return {
    startedAt: block.current?.startsAt ? Date.parse(block.current.startsAt) : Math.floor(now / periodMs) * periodMs,
    resetsAt: block.current?.endsAt ? Date.parse(block.current.endsAt) : (Math.floor(now / periodMs) + 1) * periodMs,
    periodMs,
    fruits,
  };
}

export async function getStock({ force = false }: { force?: boolean } = {}): Promise<StockSnapshot> {
  const store = await loadStoreAsync();
  const values = await getValues();
  const byName = new Map(values.items.map((i) => [i.name.toLowerCase(), i]));

  if (store.manualStock.enabled) {
    const toFruits = (names: string[]): StockFruit[] =>
      names
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => {
          const item = byName.get(n.toLowerCase());
          return {
            name: item?.name ?? n,
            image: item?.image ?? null,
            rarity: item?.rarity ?? 'Common',
            fruitType: item?.type ?? null,
            beliPrice: item?.beliPrice ?? null,
            robuxPrice: item?.robuxPrice ?? null,
            value: item?.value ?? { regular: null, permanent: null },
            demand: item?.demand ?? { regular: null, permanent: null },
            trend: item?.trend ?? { regular: null, permanent: null },
            bestUsedFor: item?.bestUsedFor ?? null,
            valueUrl: item?.valueUrl ?? null,
          };
        });
    const now = Date.now();
    const fourH = 4 * 60 * 60 * 1000;
    const twoH = 2 * 60 * 60 * 1000;
    return {
      normal: {
        startedAt: Math.floor(now / fourH) * fourH,
        resetsAt: (Math.floor(now / fourH) + 1) * fourH,
        periodMs: fourH,
        fruits: toFruits(store.manualStock.normalNames),
      },
      mirage: {
        startedAt: Math.floor(now / twoH) * twoH,
        resetsAt: (Math.floor(now / twoH) + 1) * twoH,
        periodMs: twoH,
        fruits: toFruits(store.manualStock.mirageNames),
      },
      fetchedAt: Date.parse(store.manualStock.updatedAt) || now,
      stale: false,
      source: 'manual',
    };
  }

  if (!store.settings.proxyEnabled) {
    return buildFallbackStock(values.items, 'Live proxy is disabled in Admin Settings.');
  }

  if (!force && stockCache.snapshot && Date.now() - stockCache.at < STOCK_TTL_MS) {
    return { ...stockCache.snapshot, source: 'cache' };
  }

  try {
    if (!stockCache.inflight) {
      stockCache.inflight = (async () => {
        const res = await fetch(`${SITE_BASE}/stock`, {
          headers: REQUEST_HEADERS,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} from /stock`);
        const fb = flightText(await res.text());
        const normal = parseDealerSide(fb, '"name":"Normal Stock"', 4 * 60 * 60 * 1000, byName);
        const mirage = parseDealerSide(fb, '"name":"Mirage Stock"', 2 * 60 * 60 * 1000, byName);
        if (!normal || !mirage) {
          throw new Error('Could not parse Normal/Mirage dealer blocks from /stock');
        }
        const parsed = { normal, mirage, fetchedAt: Date.now(), stale: false };
        stockCache.snapshot = parsed;
        stockCache.at = Date.now();
        return parsed;
      })();
    }
    const fresh = await stockCache.inflight;
    return { ...fresh, source: 'live' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Stock fetch failed';
    if (stockCache.snapshot) {
      return {
        ...stockCache.snapshot,
        source: 'cache',
        warning: `Using cached stock (${msg})`,
      };
    }
    return buildFallbackStock(values.items, `Showing fallback stock (${msg})`);
  } finally {
    stockCache.inflight = null;
  }
}
