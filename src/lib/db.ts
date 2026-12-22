import { Pool } from 'pg';

let _pool: Pool | null = null;
let _schemaPromise: Promise<void> | null = null;

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function isLocalConnection(url: string): boolean {
  return /^postgres(?:ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:|\/)/i.test(url);
}

export function getPool(): Pool | null {
  if (!hasDatabaseUrl()) return null;
  if (!_pool) {
    const connectionString = process.env.DATABASE_URL!;
    _pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      ssl: isLocalConnection(connectionString) ? undefined : { rejectUnauthorized: false },
    });
  }
  return _pool;
}

const APP_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS trade_listings (
  id TEXT PRIMARY KEY,
  owner_id TEXT,
  owner_name TEXT,
  trader_name TEXT NOT NULL,
  contact TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  offering JSONB NOT NULL,
  looking_for JSONB NOT NULL,
  offering_total BIGINT NOT NULL DEFAULT 0,
  looking_for_total BIGINT NOT NULL DEFAULT 0,
  verdict TEXT NOT NULL,
  diff_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  votes_w INTEGER NOT NULL DEFAULT 0,
  votes_f INTEGER NOT NULL DEFAULT 0,
  votes_l INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS item_overrides (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_kv (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "user" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  "emailVerified" BOOLEAN NOT NULL DEFAULT FALSE,
  image TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "session" (
  id TEXT PRIMARY KEY,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  token TEXT NOT NULL UNIQUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  id TEXT PRIMARY KEY,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" TIMESTAMPTZ,
  "refreshTokenExpiresAt" TIMESTAMPTZ,
  scope TEXT,
  password TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "verification" (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trade_votes (
  listing_id TEXT NOT NULL REFERENCES trade_listings(id) ON DELETE CASCADE,
  voter_key TEXT NOT NULL,
  vote TEXT NOT NULL CHECK (vote IN ('w', 'f', 'l')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (listing_id, voter_key)
);

DELETE FROM trade_listings WHERE id IN ('seed-1', 'seed-2') AND owner_id IS NULL;
`;

export async function ensureSchema(): Promise<Pool | null> {
  const pool = getPool();
  if (!pool) return null;
  if (!_schemaPromise) {
    _schemaPromise = pool
      .query(APP_SCHEMA_SQL)
      .then(() => undefined)
      .catch((err) => {
        _schemaPromise = null;
        throw err;
      });
  }
  await _schemaPromise;
  return pool;
}
