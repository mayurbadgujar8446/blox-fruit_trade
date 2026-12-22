import { NextRequest, NextResponse } from 'next/server';
import { getStock } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const force = req.nextUrl.searchParams.get('force') === '1';
  const data = await getStock({ force });
  if (force) {
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, max-age=120, stale-while-revalidate=240',
      'CDN-Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300',
      'Vercel-CDN-Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300',
    },
  });
}
