import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import type { Pool } from 'pg';
import { ensureSchema, getPool } from './db';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
}

function checkAdminEmail(email: string | null | undefined): boolean {
  const configured = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  if (!configured || !email) return false;
  return email.trim().toLowerCase() === configured;
}

function getAuthSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  const fallbackSeed = process.env.ADMIN_PASSWORD || 'blox-fruit-trade-dev-secret';
  return crypto.createHash('sha256').update(`bft-better-auth:${fallbackSeed}`).digest('hex');
}

function createAuth(pool: Pool) {
  return betterAuth({
    database: pool,
    secret: getAuthSecret(),
    ...(process.env.BETTER_AUTH_URL ? { baseURL: process.env.BETTER_AUTH_URL } : {}),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    plugins: [nextCookies()],
  });
}

type BetterAuthInstance = ReturnType<typeof createAuth>;

let _auth: BetterAuthInstance | null = null;

export function getAuth(): BetterAuthInstance | null {
  const pool = getPool();
  if (!pool) return null;

  if (!_auth) {
    _auth = createAuth(pool);
  }
  return _auth;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const pool = await ensureSchema();
    if (!pool) return null;
    const auth = getAuth();
    if (!auth) return null;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return null;
    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      isAdmin: checkAdminEmail(session.user.email),
    };
  } catch {
    return null;
  }
}
