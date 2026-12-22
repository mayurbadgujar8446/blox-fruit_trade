import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import {
  deleteListingAsync,
  getListingByIdAsync,
  updateListingStatusAsync,
} from '@/lib/store';
import { getCurrentUser } from '@/lib/user-auth';

async function canModifyListing(id: string): Promise<{ allowed: boolean; exists: boolean; authenticated: boolean }> {
  const isAdmin = await isAdminAuthenticated();
  const user = await getCurrentUser();
  if (!isAdmin && !user) {
    return { allowed: false, exists: true, authenticated: false };
  }
  const existing = await getListingByIdAsync(id);
  if (!existing) {
    return { allowed: false, exists: false, authenticated: true };
  }
  const isOwner = Boolean(user && existing.ownerId && existing.ownerId === user.id);
  return { allowed: isAdmin || isOwner, exists: true, authenticated: true };
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const authz = await canModifyListing(id);
  if (!authz.authenticated) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!authz.exists) {
    return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  }
  if (!authz.allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as { status?: 'open' | 'closed' };
  const nextStatus = body.status === 'closed' ? 'closed' : 'open';
  const ok = await updateListingStatusAsync(id, nextStatus);
  if (!ok) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  return NextResponse.json({ ok: true, status: nextStatus });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const authz = await canModifyListing(id);
  if (!authz.authenticated) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!authz.exists) {
    return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  }
  if (!authz.allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await deleteListingAsync(id);
  return NextResponse.json({ ok: true });
}
