import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { slugify } from '@/lib/format';
import { deleteOverrideAsync, upsertOverrideAsync } from '@/lib/store';
import type { ItemCategory, ItemOverride } from '@/lib/types';

function numOrNull(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    category?: ItemCategory;
    rarity?: string;
    image?: string | null;
    type?: string | null;
    regValue?: number | string | null;
    permValue?: number | string | null;
    regDemand?: number | string | null;
    permDemand?: number | string | null;
    regTrend?: string | null;
    permTrend?: string | null;
    beliPrice?: number | string | null;
    robuxPrice?: number | string | null;
    bestUsedFor?: string | null;
    hidden?: boolean;
    isCustom?: boolean;
  };

  const id = String(body.id || (body.name ? slugify(body.name) : '')).trim();
  if (!id) {
    return NextResponse.json({ error: 'Item ID or name is required.' }, { status: 400 });
  }

  const override: ItemOverride = {
    id,
    name: body.name?.trim() || undefined,
    category: body.category,
    rarity: body.rarity,
    image: body.image !== undefined ? (body.image?.trim() || null) : undefined,
    type: body.type !== undefined ? (body.type?.trim() || null) : undefined,
    value: {
      regular: numOrNull(body.regValue),
      permanent: numOrNull(body.permValue),
    },
    demand: {
      regular: numOrNull(body.regDemand),
      permanent: numOrNull(body.permDemand),
    },
    trend: {
      regular: body.regTrend !== undefined ? (body.regTrend || null) : undefined,
      permanent: body.permTrend !== undefined ? (body.permTrend || null) : undefined,
    },
    beliPrice: numOrNull(body.beliPrice),
    robuxPrice: numOrNull(body.robuxPrice),
    bestUsedFor: body.bestUsedFor !== undefined ? (body.bestUsedFor?.trim() || null) : undefined,
    hidden: body.hidden,
    isCustom: body.isCustom,
    updatedAt: new Date().toISOString(),
  };

  await upsertOverrideAsync(override);
  revalidatePath('/');
  revalidatePath('/calculator');
  revalidatePath('/stock');
  return NextResponse.json({ ok: true, id });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  await deleteOverrideAsync(id);
  revalidatePath('/');
  revalidatePath('/calculator');
  revalidatePath('/stock');
  return NextResponse.json({ ok: true });
}
