import { NextRequest, NextResponse } from 'next/server';
import { getValues } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const force = req.nextUrl.searchParams.get('force') === '1';
  const data = await getValues({ force });
  if (force) {
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
      'CDN-Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800',
      'Vercel-CDN-Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800',
    },
  });
}
