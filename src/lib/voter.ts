import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { getCurrentUser, type SessionUser } from './user-auth';

export const VOTER_COOKIE = 'bft_voter_id';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getVoterKey(existingUser?: SessionUser | null): Promise<string | null> {
  const user = existingUser === undefined ? await getCurrentUser() : existingUser;
  if (user) return `user:${user.id}`;
  const jar = await cookies();
  const raw = jar.get(VOTER_COOKIE)?.value;
  if (raw && UUID_RE.test(raw)) return `anon:${raw}`;
  return null;
}

export async function getOrCreateVoterIdentity(
  req: NextRequest,
): Promise<{ voterKey: string; newCookieValue?: string }> {
  const user = await getCurrentUser();
  if (user) return { voterKey: `user:${user.id}` };

  const existing = req.cookies.get(VOTER_COOKIE)?.value;
  if (existing && UUID_RE.test(existing)) {
    return { voterKey: `anon:${existing}` };
  }

  const fresh = crypto.randomUUID();
  return { voterKey: `anon:${fresh}`, newCookieValue: fresh };
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return req.nextUrl.protocol === 'https:';
}
