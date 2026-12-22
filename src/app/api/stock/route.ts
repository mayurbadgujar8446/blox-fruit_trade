import { NextRequest, NextResponse } from 'next/server';
import { getStock } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const force = req.nextUrl.searchParams.get('force') === '1';
  const data = await getStock({ force });
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=45',
    },
  });
}
