import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { updateStore } from '@/lib/store';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { status?: 'open' | 'closed' };
  const nextStatus = body.status === 'closed' ? 'closed' : 'open';

  let found = false;
  updateStore((store) => {
    const listing = store.listings.find((l) => l.id === id);
    if (listing) {
      listing.status = nextStatus;
      found = true;
    }
    return store;
  });

  if (!found) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  return NextResponse.json({ ok: true, status: nextStatus });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await context.params;
  updateStore((store) => {
    store.listings = store.listings.filter((l) => l.id !== id);
    return store;
  });
  return NextResponse.json({ ok: true });
}
