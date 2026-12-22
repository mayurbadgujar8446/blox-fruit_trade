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
  }

  if (!memoryStore) {
    memoryStore = defaultStore();
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(memoryStore, null, 2), 'utf8');
    } catch {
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
  }
  return next;
}

export function updateStore(updater: (current: AppStore) => AppStore): AppStore {
  const current = readStore();
  return writeStore(updater(structuredClone(current)));
}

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

export interface AppConfig {
  overrides: Record<string, ItemOverride>;
  manualStock: ManualStockOverride;
  settings: AppSettings;
}

const CONFIG_CACHE_TTL_MS = 60 * 1000;
let configCache: { value: AppConfig; at: number } | null = null;

export function invalidateConfigCache(): void {
  configCache = null;
}

export async function loadConfigAsync(): Promise<AppConfig> {
  if (configCache && Date.now() - configCache.at < CONFIG_CACHE_TTL_MS) {
    return configCache.value;
  }

  const pool = await ensureSchema();
  if (!pool) {
    const local = readStore();
    const value: AppConfig = {
      overrides: local.overrides,
      manualStock: local.manualStock,
      settings: local.settings,
    };
    configCache = { value, at: Date.now() };
    return value;
  }

  const base = defaultStore();
  const [ovRes, kvRes] = await Promise.all([
    pool.query<{ id: string; data: ItemOverride }>('SELECT id, data FROM item_overrides'),
    pool.query<{ key: string; value: unknown }>('SELECT key, value FROM app_kv'),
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

  const value: AppConfig = { overrides, manualStock, settings };
  configCache = { value, at: Date.now() };
  return value;
}

export async function loadStoreAsync(): Promise<AppStore> {
  const pool = await ensureSchema();
  if (!pool) return readStore();

  const [config, trRes] = await Promise.all([
    loadConfigAsync(),
    pool.query<TradeRow>('SELECT * FROM trade_listings ORDER BY created_at DESC LIMIT 200'),
  ]);

  return {
    overrides: config.overrides,
    listings: trRes.rows.map(rowToListing),
    manualStock: config.manualStock,
    settings: config.settings,
  };
}

export async function listListingsAsync(): Promise<TradeListing[]> {
  const pool = await ensureSchema();
  if (!pool) return readStore().listings;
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

const memoryVotes = new Map<string, Record<string, 'w' | 'f' | 'l'>>();

export type VoteChoice = 'w' | 'f' | 'l';

export type VoteResult =
  | { status: 'ok'; userVote: VoteChoice; votes: { w: number; f: number; l: number } }
  | { status: 'already_voted'; userVote: VoteChoice; votes: { w: number; f: number; l: number } }
  | { status: 'not_found' };

export async function getVotesByVoterAsync(
  voterKey: string | null,
): Promise<Record<string, VoteChoice>> {
  if (!voterKey) return {};
  const pool = await ensureSchema();
  if (!pool) {
    return { ...(memoryVotes.get(voterKey) ?? {}) };
  }
  const { rows } = await pool.query<{ listing_id: string; vote: VoteChoice }>(
    'SELECT listing_id, vote FROM trade_votes WHERE voter_key = $1',
    [voterKey],
  );
  const out: Record<string, VoteChoice> = {};
  for (const row of rows) {
    if (row.vote === 'w' || row.vote === 'f' || row.vote === 'l') {
      out[row.listing_id] = row.vote;
    }
  }
  return out;
}

export async function voteListingAsync(
  id: string,
  vote: VoteChoice,
  voterKey: string,
): Promise<VoteResult> {
  const pool = await ensureSchema();
  if (!pool) {
    const store = readStore();
    const found = store.listings.find((l) => l.id === id);
    if (!found) return { status: 'not_found' };

    const userMap = memoryVotes.get(voterKey) ?? {};
    if (userMap[id]) {
      return { status: 'already_voted', userVote: userMap[id], votes: { ...found.votes } };
    }
    userMap[id] = vote;
    memoryVotes.set(voterKey, userMap);

    let updated: { w: number; f: number; l: number } = { ...found.votes };
    updateStore((next) => {
      const target = next.listings.find((l) => l.id === id);
      if (target) {
        target.votes[vote] += 1;
        updated = { ...target.votes };
      }
      return next;
    });
    return { status: 'ok', userVote: vote, votes: updated };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const listingRes = await client.query<{ votes_w: number; votes_f: number; votes_l: number }>(
      'SELECT votes_w, votes_f, votes_l FROM trade_listings WHERE id = $1 FOR UPDATE',
      [id],
    );
    if (!listingRes.rows[0]) {
      await client.query('ROLLBACK');
      return { status: 'not_found' };
    }

    const ins = await client.query(
      `INSERT INTO trade_votes (listing_id, voter_key, vote)
       VALUES ($1, $2, $3)
       ON CONFLICT (listing_id, voter_key) DO NOTHING`,
      [id, voterKey, vote],
    );

    if ((ins.rowCount ?? 0) === 0) {
      const existing = await client.query<{ vote: VoteChoice }>(
        'SELECT vote FROM trade_votes WHERE listing_id = $1 AND voter_key = $2',
        [id, voterKey],
      );
      await client.query('COMMIT');
      const row = listingRes.rows[0];
      return {
        status: 'already_voted',
        userVote: existing.rows[0]?.vote ?? vote,
        votes: { w: Number(row.votes_w), f: Number(row.votes_f), l: Number(row.votes_l) },
      };
    }

    const col = vote === 'w' ? 'votes_w' : vote === 'f' ? 'votes_f' : 'votes_l';
    const upd = await client.query<{ votes_w: number; votes_f: number; votes_l: number }>(
      `UPDATE trade_listings SET ${col} = ${col} + 1 WHERE id = $1 RETURNING votes_w, votes_f, votes_l`,
      [id],
    );
    await client.query('COMMIT');
    const row = upd.rows[0];
    return {
      status: 'ok',
      userVote: vote,
      votes: { w: Number(row.votes_w), f: Number(row.votes_f), l: Number(row.votes_l) },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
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
    invalidateConfigCache();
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
  invalidateConfigCache();
}

export async function deleteOverrideAsync(id: string): Promise<void> {
  const pool = await ensureSchema();
  if (!pool) {
    updateStore((store) => {
      delete store.overrides[id];
      return store;
    });
    invalidateConfigCache();
    return;
  }
  await pool.query('DELETE FROM item_overrides WHERE id = $1', [id]);
  invalidateConfigCache();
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
    invalidateConfigCache();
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
  invalidateConfigCache();

  return { settings: nextSettings, manualStock: nextManualStock };
}
