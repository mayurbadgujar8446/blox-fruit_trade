import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { slugify } from '@/lib/format';
import { updateStore } from '@/lib/store';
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

  updateStore((store) => {
    store.overrides[id] = {
      ...store.overrides[id],
      ...override,
      value: {
        ...store.overrides[id]?.value,
        ...(override.value?.regular !== undefined ? { regular: override.value.regular } : {}),
        ...(override.value?.permanent !== undefined ? { permanent: override.value.permanent } : {}),
      },
      demand: {
        ...store.overrides[id]?.demand,
        ...(override.demand?.regular !== undefined ? { regular: override.demand.regular } : {}),
        ...(override.demand?.permanent !== undefined ? { permanent: override.demand.permanent } : {}),
      },
      trend: {
        ...store.overrides[id]?.trend,
        ...(override.trend?.regular !== undefined ? { regular: override.trend.regular } : {}),
        ...(override.trend?.permanent !== undefined ? { permanent: override.trend.permanent } : {}),
      },
    };
    return store;
  });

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
  updateStore((store) => {
    delete store.overrides[id];
    return store;
  });
  return NextResponse.json({ ok: true });
}
