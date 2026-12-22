import crypto from 'node:crypto';
import { getCurrentUser } from './user-auth';

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const configured = getAdminEmail();
  if (!configured || !email) return false;
  return email.trim().toLowerCase() === configured;
}

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD ?? '';
}

export function verifyPassword(input: string): boolean {
  const pw = getAdminPassword();
  if (!pw) return false;
  const expected = Buffer.from(pw, 'utf8');
  const candidate = Buffer.from(String(input ?? ''), 'utf8');
  if (expected.length !== candidate.length) return false;
  return crypto.timingSafeEqual(expected, candidate);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user?.isAdmin);
}
