import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { readStore } from '@/lib/store';
import { getValues } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const store = readStore();
  const values = await getValues({ includeHidden: true });
  return NextResponse.json({
    values,
    overrides: store.overrides,
    listings: store.listings,
    manualStock: store.manualStock,
    settings: store.settings,
  });
}
