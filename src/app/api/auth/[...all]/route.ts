import { NextRequest, NextResponse } from 'next/server';
import { toNextJsHandler } from 'better-auth/next-js';
import type { Pool } from 'pg';
import { isAdminEmail, verifyPassword } from '@/lib/auth';
import { ensureSchema } from '@/lib/db';
import { getAuth } from '@/lib/user-auth';

export const dynamic = 'force-dynamic';

async function syncAdminAccount(
  pool: Pool,
  auth: NonNullable<ReturnType<typeof getAuth>>,
  email: string,
  password: string,
) {
  const normalized = email.trim().toLowerCase();
  const { rows } = await pool.query<{ id: string }>(
    'SELECT id FROM "user" WHERE LOWER(email) = $1 LIMIT 1',
    [normalized],
  );
  if (!rows[0]) {
    await auth.api.signUpEmail({
      body: {
        name: 'Admin',
        email: normalized,
        password,
      },
    });
    return;
  }
  const ctx = await auth.$context;
  const hashed = await ctx.password.hash(password);
  await pool.query(
    `UPDATE "account" SET password = $1, "updatedAt" = NOW()
     WHERE "userId" = $2 AND "providerId" = 'credential'`,
    [hashed, rows[0].id],
  );
}

async function handle(req: NextRequest) {
  const pool = await ensureSchema();
  const auth = getAuth();
  if (!pool || !auth) {
    return NextResponse.json(
      { error: 'Database is not configured yet. Connect Neon Postgres (DATABASE_URL) in Vercel.' },
      { status: 503 },
    );
  }

  const handlers = toNextJsHandler(auth);

  if (req.method === 'POST') {
    const pathname = req.nextUrl.pathname;

    if (pathname.endsWith('/sign-up/email')) {
      const rawBody = await req.text();
      let email = '';
      try {
        email = String((JSON.parse(rawBody) as { email?: string }).email ?? '');
      } catch {
        email = '';
      }
      if (isAdminEmail(email)) {
        return NextResponse.json(
          { message: 'This email address is reserved.' },
          { status: 403 },
        );
      }
      const nextHeaders = new Headers(req.headers);
      nextHeaders.delete('content-length');
      return handlers.POST(
        new Request(req.url, { method: 'POST', headers: nextHeaders, body: rawBody }),
      );
    }

    if (pathname.endsWith('/sign-in/email')) {
      const rawBody = await req.text();
      let email = '';
      let password = '';
      try {
        const parsed = JSON.parse(rawBody) as { email?: string; password?: string };
        email = String(parsed.email ?? '');
        password = String(parsed.password ?? '');
      } catch {
        email = '';
      }
      if (isAdminEmail(email)) {
        if (!verifyPassword(password)) {
          return NextResponse.json(
            { message: 'Invalid email or password.' },
            { status: 401 },
          );
        }
        await syncAdminAccount(pool, auth, email, password);
      }
      const nextHeaders = new Headers(req.headers);
      nextHeaders.delete('content-length');
      return handlers.POST(
        new Request(req.url, { method: 'POST', headers: nextHeaders, body: rawBody }),
      );
    }

    return handlers.POST(req);
  }

  return handlers.GET(req);
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
