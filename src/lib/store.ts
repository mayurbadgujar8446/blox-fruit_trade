import fs from 'node:fs';
import path from 'node:path';
import { ensureSchema } from './db';
import { STARTER_LISTINGS } from './fallback-data';
import type {
  AppSettings,
  AppStore,
  ItemOverride,
  ManualStockOverride,
  TradeListing,
} from './types';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), 'data');

const STORE_PATH = path.join(DATA_DIR, 'store.json');

function defaultStore(): AppStore {
  return {
    overrides: {},
    listings: [...STARTER_LISTINGS],
    manualStock: {
      enabled: false,
      normalNames: [],
      mirageNames: [],
      updatedAt: new Date().toISOString(),
    },
    settings: {
      proxyEnabled: true,
      announcement: '',
    },
  };
}

let memoryStore: AppStore | null = null;

export function readStore(): AppStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<AppStore>;
      const base = defaultStore();
      memoryStore = {
        overrides: raw.overrides ?? {},
        listings: Array.isArray(raw.listings) ? raw.listings : base.listings,
        manualStock: raw.manualStock ?? base.manualStock,
        settings: {
          proxyEnabled: raw.settings?.proxyEnabled ?? true,
          announcement: raw.settings?.announcement ?? '',
        },
      };
      return memoryStore;
    }
  } catch {
    // Read-only or malformed file — fall back to memory store
  }

  if (!memoryStore) {
    memoryStore = defaultStore();
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(memoryStore, null, 2), 'utf8');
    } catch {
      // Ignore write failures on read-only hosts
    }
  }
  return memoryStore;
}

export function writeStore(next: AppStore): AppStore {
  memoryStore = next;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Keep memory store updated even if disk is read-only
  }
  return next;
}

export function updateStore(updater: (current: AppStore) => AppStore): AppStore {
  const current = readStore();
  return writeStore(updater(structuredClone(current)));
}

/* ── PostgreSQL-backed async helpers (used when DATABASE_URL is set) ───── */

interface TradeRow {
  id: string;
  owner_id: string | null;
  owner_name: string | null;
  trader_name: string;
  contact: string;
  note: string;
  offering: TradeListing['offering'];
  looking_for: TradeListing['lookingFor'];
  offering_total: string | number;
  looking_for_total: string | number;
  verdict: TradeListing['verdict'];
  diff_percent: number;
  status: 'open' | 'closed';
  votes_w: number;
  votes_f: number;
  votes_l: number;
  created_at: Date | string;
}

function rowToListing(row: TradeRow): TradeListing {
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    traderName: row.trader_name,
    contact: row.contact,
    note: row.note,
    offering: row.offering,
    lookingFor: row.looking_for,
    offeringTotal: Number(row.offering_total) || 0,
    lookingForTotal: Number(row.looking_for_total) || 0,
    verdict: row.verdict,
    diffPercent: Number(row.diff_percent) || 0,
    status: row.status === 'closed' ? 'closed' : 'open',
    votes: {
      w: Number(row.votes_w) || 0,
      f: Number(row.votes_f) || 0,
      l: Number(row.votes_l) || 0,
    },
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

let seededListings = false;

async function ensureSeededListings() {
  if (seededListings) return;
  const pool = await ensureSchema();
  if (!pool) return;
  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM trade_listings');
  if (Number(rows[0]?.count ?? 0) === 0) {
    for (const l of STARTER_LISTINGS) {
      await pool.query(
        `INSERT INTO trade_listings
          (id, owner_id, owner_name, trader_name, contact, note, offering, looking_for, offering_total, looking_for_total, verdict, diff_percent, status, votes_w, votes_f, votes_l, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         ON CONFLICT (id) DO NOTHING`,
        [
          l.id,
          null,
          l.traderName,
          l.traderName,
          l.contact,
          l.note,
          JSON.stringify(l.offering),
          JSON.stringify(l.lookingFor),
          l.offeringTotal,
          l.lookingForTotal,
          l.verdict,
          l.diffPercent,
          l.status,
          l.votes.w,
          l.votes.f,
          l.votes.l,
          l.createdAt,
        ],
      );
    }
  }
  seededListings = true;
}

export async function loadStoreAsync(): Promise<AppStore> {
  const pool = await ensureSchema();
  if (!pool) return readStore();

  await ensureSeededListings();
  const base = defaultStore();

  const [ovRes, kvRes, trRes] = await Promise.all([
    pool.query<{ id: string; data: ItemOverride }>('SELECT id, data FROM item_overrides'),
    pool.query<{ key: string; value: unknown }>('SELECT key, value FROM app_kv'),
    pool.query<TradeRow>('SELECT * FROM trade_listings ORDER BY created_at DESC LIMIT 200'),
  ]);

  const overrides: Record<string, ItemOverride> = {};
  for (const row of ovRes.rows) {
    overrides[row.id] = row.data;
  }

  let settings: AppSettings = base.settings;
  let manualStock: ManualStockOverride = base.manualStock;
  for (const row of kvRes.rows) {
    if (row.key === 'settings' && row.value) {
      const val = row.value as Partial<AppSettings>;
      settings = {
        proxyEnabled: val.proxyEnabled ?? true,
        announcement: val.announcement ?? '',
      };
    }
    if (row.key === 'manual_stock' && row.value) {
      manualStock = row.value as ManualStockOverride;
    }
  }

  return {
    overrides,
    listings: trRes.rows.map(rowToListing),
    manualStock,
    settings,
  };
}

export async function listListingsAsync(): Promise<TradeListing[]> {
  const pool = await ensureSchema();
  if (!pool) return readStore().listings;
  await ensureSeededListings();
  const { rows } = await pool.query<TradeRow>(
    'SELECT * FROM trade_listings ORDER BY created_at DESC LIMIT 200',
  );
  return rows.map(rowToListing);
}

export async function getListingByIdAsync(id: string): Promise<TradeListing | null> {
  const pool = await ensureSchema();
  if (!pool) return readStore().listings.find((l) => l.id === id) ?? null;
  const { rows } = await pool.query<TradeRow>('SELECT * FROM trade_listings WHERE id = $1', [id]);
  return rows[0] ? rowToListing(rows[0]) : null;
}

export async function createListingAsync(listing: TradeListing): Promise<TradeListing> {
  const pool = await ensureSchema();
  if (!pool) {
    updateStore((store) => {
      store.listings = [listing, ...store.listings].slice(0, 200);
      return store;
    });
    return listing;
  }
  await pool.query(
    `INSERT INTO trade_listings
      (id, owner_id, owner_name, trader_name, contact, note, offering, looking_for, offering_total, looking_for_total, verdict, diff_percent, status, votes_w, votes_f, votes_l, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [
      listing.id,
      listing.ownerId ?? null,
      listing.ownerName ?? null,
      listing.traderName,
      listing.contact,
      listing.note,
      JSON.stringify(listing.offering),
      JSON.stringify(listing.lookingFor),
      listing.offeringTotal,
      listing.lookingForTotal,
      listing.verdict,
      listing.diffPercent,
      listing.status,
      listing.votes.w,
      listing.votes.f,
      listing.votes.l,
      listing.createdAt,
    ],
  );
  return listing;
}

export async function voteListingAsync(
  id: string,
  vote: 'w' | 'f' | 'l',
): Promise<{ w: number; f: number; l: number } | null> {
  const pool = await ensureSchema();
  if (!pool) {
    let updated: { w: number; f: number; l: number } | null = null;
    updateStore((store) => {
      const found = store.listings.find((l) => l.id === id);
      if (found) {
        found.votes[vote] += 1;
        updated = { ...found.votes };
      }
      return store;
    });
    return updated;
  }
  const col = vote === 'w' ? 'votes_w' : vote === 'f' ? 'votes_f' : 'votes_l';
  const { rows } = await pool.query<{ votes_w: number; votes_f: number; votes_l: number }>(
    `UPDATE trade_listings SET ${col} = ${col} + 1 WHERE id = $1 RETURNING votes_w, votes_f, votes_l`,
    [id],
  );
  if (!rows[0]) return null;
  return { w: rows[0].votes_w, f: rows[0].votes_f, l: rows[0].votes_l };
}

export async function updateListingStatusAsync(
  id: string,
  status: 'open' | 'closed',
): Promise<boolean> {
  const pool = await ensureSchema();
  if (!pool) {
    let found = false;
    updateStore((store) => {
      const listing = store.listings.find((l) => l.id === id);
      if (listing) {
        listing.status = status;
        found = true;
      }
      return store;
    });
    return found;
  }
  const res = await pool.query('UPDATE trade_listings SET status = $1 WHERE id = $2', [status, id]);
  return (res.rowCount ?? 0) > 0;
}

export async function deleteListingAsync(id: string): Promise<void> {
  const pool = await ensureSchema();
  if (!pool) {
    updateStore((store) => {
      store.listings = store.listings.filter((l) => l.id !== id);
      return store;
    });
    return;
  }
  await pool.query('DELETE FROM trade_listings WHERE id = $1', [id]);
}

export async function upsertOverrideAsync(override: ItemOverride): Promise<void> {
  const pool = await ensureSchema();
  if (!pool) {
    updateStore((store) => {
      const prev = store.overrides[override.id];
      store.overrides[override.id] = {
        ...prev,
        ...override,
        value: {
          ...prev?.value,
          ...(override.value?.regular !== undefined ? { regular: override.value.regular } : {}),
          ...(override.value?.permanent !== undefined ? { permanent: override.value.permanent } : {}),
        },
        demand: {
          ...prev?.demand,
          ...(override.demand?.regular !== undefined ? { regular: override.demand.regular } : {}),
          ...(override.demand?.permanent !== undefined ? { permanent: override.demand.permanent } : {}),
        },
        trend: {
          ...prev?.trend,
          ...(override.trend?.regular !== undefined ? { regular: override.trend.regular } : {}),
          ...(override.trend?.permanent !== undefined ? { permanent: override.trend.permanent } : {}),
        },
      };
      return store;
    });
    return;
  }

  const prevRes = await pool.query<{ data: ItemOverride }>(
    'SELECT data FROM item_overrides WHERE id = $1',
    [override.id],
  );
  const prev = prevRes.rows[0]?.data;
  const merged: ItemOverride = {
    ...prev,
    ...override,
    value: {
      ...prev?.value,
      ...(override.value?.regular !== undefined ? { regular: override.value.regular } : {}),
      ...(override.value?.permanent !== undefined ? { permanent: override.value.permanent } : {}),
    },
    demand: {
      ...prev?.demand,
      ...(override.demand?.regular !== undefined ? { regular: override.demand.regular } : {}),
      ...(override.demand?.permanent !== undefined ? { permanent: override.demand.permanent } : {}),
    },
    trend: {
      ...prev?.trend,
      ...(override.trend?.regular !== undefined ? { regular: override.trend.regular } : {}),
      ...(override.trend?.permanent !== undefined ? { permanent: override.trend.permanent } : {}),
    },
  };
  await pool.query(
    `INSERT INTO item_overrides (id, data, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
    [override.id, JSON.stringify(merged)],
  );
}

export async function deleteOverrideAsync(id: string): Promise<void> {
  const pool = await ensureSchema();
  if (!pool) {
    updateStore((store) => {
      delete store.overrides[id];
      return store;
    });
    return;
  }
  await pool.query('DELETE FROM item_overrides WHERE id = $1', [id]);
}

export async function saveSettingsAndStockAsync(patch: {
  proxyEnabled?: boolean;
  announcement?: string;
  manualStock?: {
    enabled?: boolean;
    normalNames?: string[];
    mirageNames?: string[];
  };
}): Promise<{ settings: AppSettings; manualStock: ManualStockOverride }> {
  const current = await loadStoreAsync();
  const nextSettings: AppSettings = {
    proxyEnabled:
      typeof patch.proxyEnabled === 'boolean' ? patch.proxyEnabled : current.settings.proxyEnabled,
    announcement:
      typeof patch.announcement === 'string'
        ? patch.announcement.trim().slice(0, 240)
        : current.settings.announcement,
  };
  const nextManualStock: ManualStockOverride = patch.manualStock
    ? {
        enabled: patch.manualStock.enabled ?? current.manualStock.enabled,
        normalNames: Array.isArray(patch.manualStock.normalNames)
          ? patch.manualStock.normalNames.map((s) => s.trim()).filter(Boolean)
          : current.manualStock.normalNames,
        mirageNames: Array.isArray(patch.manualStock.mirageNames)
          ? patch.manualStock.mirageNames.map((s) => s.trim()).filter(Boolean)
          : current.manualStock.mirageNames,
        updatedAt: new Date().toISOString(),
      }
    : current.manualStock;

  const pool = await ensureSchema();
  if (!pool) {
    updateStore((store) => {
      store.settings = nextSettings;
      store.manualStock = nextManualStock;
      return store;
    });
    return { settings: nextSettings, manualStock: nextManualStock };
  }

  await Promise.all([
    pool.query(
      `INSERT INTO app_kv (key, value, updated_at)
       VALUES ('settings', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(nextSettings)],
    ),
    pool.query(
      `INSERT INTO app_kv (key, value, updated_at)
       VALUES ('manual_stock', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(nextManualStock)],
    ),
  ]);

  return { settings: nextSettings, manualStock: nextManualStock };
}
