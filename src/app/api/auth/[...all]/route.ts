import { NextRequest, NextResponse } from 'next/server';
import { toNextJsHandler } from 'better-auth/next-js';
import { ensureSchema } from '@/lib/db';
import { getAuth } from '@/lib/user-auth';

export const dynamic = 'force-dynamic';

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
  return req.method === 'POST' ? handlers.POST(req) : handlers.GET(req);
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
