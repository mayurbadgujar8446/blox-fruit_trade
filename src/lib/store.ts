import fs from 'node:fs';
import path from 'node:path';
import { STARTER_LISTINGS } from './fallback-data';
import type { AppStore } from './types';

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
