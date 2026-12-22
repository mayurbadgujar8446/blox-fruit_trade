import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { loadStoreAsync } from '@/lib/store';
import { getValues } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const [store, values] = await Promise.all([
    loadStoreAsync(),
    getValues({ includeHidden: true }),
  ]);
  return NextResponse.json({
    values,
    overrides: store.overrides,
    listings: store.listings,
    manualStock: store.manualStock,
    settings: store.settings,
  });
}
