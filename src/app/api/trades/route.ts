import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { readStore, updateStore } from '@/lib/store';
import { getValues } from '@/lib/upstream';
import { evaluateTrade } from '@/lib/wfl';
import { itemEffectiveValue } from '@/lib/format';
import type { TradeListing, TradeSlot } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = readStore();
  return NextResponse.json({ listings: store.listings });
}

interface IncomingSlot {
  itemId: string;
  kind?: 'regular' | 'permanent';
  quantity?: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      traderName?: string;
      contact?: string;
      note?: string;
      offering?: IncomingSlot[];
      lookingFor?: IncomingSlot[];
    };

    const traderName = String(body.traderName ?? '').trim().slice(0, 32);
    const contact = String(body.contact ?? '').trim().slice(0, 64);
    const note = String(body.note ?? '').trim().slice(0, 220);

    if (!traderName) {
      return NextResponse.json({ error: 'Trader name is required.' }, { status: 400 });
    }
    if (!contact) {
      return NextResponse.json({ error: 'Contact (Roblox user or Discord) is required.' }, { status: 400 });
    }

    const { items } = await getValues();
    const byId = new Map(items.map((i) => [i.id, i]));

    const resolveSlots = (raw: IncomingSlot[] | undefined): TradeSlot[] => {
      if (!Array.isArray(raw)) return [];
      const out: TradeSlot[] = [];
      for (const s of raw.slice(0, 8)) {
        const item = byId.get(String(s.itemId));
        if (!item) continue;
        const kind = s.kind === 'permanent' ? 'permanent' : 'regular';
        const quantity = Math.min(20, Math.max(1, Math.floor(Number(s.quantity) || 1)));
        const unitValue = itemEffectiveValue(item, kind);
        out.push({
          itemId: item.id,
          name: item.name,
          kind,
          quantity,
          unitValue,
          image: item.image,
          rarity: item.rarity,
        });
      }
      return out;
    };

    const offering = resolveSlots(body.offering);
    const lookingFor = resolveSlots(body.lookingFor);

    if (!offering.length || !lookingFor.length) {
      return NextResponse.json(
        { error: 'Please add at least 1 item to both Offering and Looking For.' },
        { status: 400 },
      );
    }

    const offeringTotal = offering.reduce((sum, s) => sum + s.unitValue * s.quantity, 0);
    const lookingForTotal = lookingFor.reduce((sum, s) => sum + s.unitValue * s.quantity, 0);
    const wfl = evaluateTrade(offeringTotal, lookingForTotal);

    const listing: TradeListing = {
      id: crypto.randomUUID(),
      traderName,
      contact,
      note,
      offering,
      lookingFor,
      offeringTotal,
      lookingForTotal,
      verdict: wfl.label,
      diffPercent: wfl.percent,
      status: 'open',
      createdAt: new Date().toISOString(),
      votes: { w: 0, f: 0, l: 0 },
    };

    updateStore((store) => {
      store.listings = [listing, ...store.listings].slice(0, 200);
      return store;
    });

    return NextResponse.json({ listing }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid trade listing payload.' }, { status: 400 });
  }
}
