'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Minus,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ItemAvatar } from '@/components/ItemAvatar';
import { SourceBadge } from '@/components/SourceBadge';
import {
  compactValue,
  itemEffectiveValue,
  normalizeQuery,
  rarityColor,
  withCommas,
} from '@/lib/format';
import { evaluateTrade, wflToneColor } from '@/lib/wfl';
import type { BloxItem, ItemCategory, ValuesResponse } from '@/lib/types';

interface SlotEntry {
  uid: string;
  item: BloxItem;
  kind: 'regular' | 'permanent';
  quantity: number;
}

const MAX_SLOTS = 8;

export function CalculatorClient({
  initial,
  initialOfferId,
}: {
  initial: ValuesResponse;
  initialOfferId?: string;
}) {
  const router = useRouter();
  const [offering, setOffering] = useState<SlotEntry[]>(() => {
    if (!initialOfferId) return [];
    const found = initial.items.find((i) => i.id === initialOfferId);
    if (!found) return [];
    return [{ uid: `init-${found.id}`, item: found, kind: 'regular', quantity: 1 }];
  });

  useEffect(() => {
    if (initialOfferId) return;
    const offerId = new URLSearchParams(window.location.search).get('offer');
    if (!offerId) return;
    const found = initial.items.find((i) => i.id === offerId);
    if (!found) return;
    setOffering((prev) =>
      prev.length > 0 ? prev : [{ uid: `init-${found.id}`, item: found, kind: 'regular', quantity: 1 }],
    );
  }, [initial.items, initialOfferId]);
  const [lookingFor, setLookingFor] = useState<SlotEntry[]>([]);
  const [pickerSide, setPickerSide] = useState<'offer' | 'receive' | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerCat, setPickerCat] = useState<'All' | ItemCategory>('All');
  const [pickerKind, setPickerKind] = useState<'regular' | 'permanent'>('regular');

  const offerTotal = useMemo(
    () => offering.reduce((sum, s) => sum + itemEffectiveValue(s.item, s.kind) * s.quantity, 0),
    [offering],
  );
  const receiveTotal = useMemo(
    () => lookingFor.reduce((sum, s) => sum + itemEffectiveValue(s.item, s.kind) * s.quantity, 0),
    [lookingFor],
  );

  const result = useMemo(() => evaluateTrade(offerTotal, receiveTotal), [offerTotal, receiveTotal]);
  const tone = wflToneColor(result.label);

  const totalSum = offerTotal + receiveTotal;
  const offerShare = totalSum > 0 ? Math.round((offerTotal / totalSum) * 100) : 50;

  const pickerItems = useMemo(() => {
    const q = normalizeQuery(pickerQuery);
    return initial.items
      .filter((item) => {
        if (pickerCat !== 'All' && item.category !== pickerCat) return false;
        if (pickerKind === 'permanent' && !item.value.permanent) return false;
        if (q && !normalizeQuery(item.name).includes(q)) return false;
        return true;
      })
      .sort((a, b) => itemEffectiveValue(b, pickerKind) - itemEffectiveValue(a, pickerKind));
  }, [initial.items, pickerQuery, pickerCat, pickerKind]);

  function addItem(side: 'offer' | 'receive', item: BloxItem, kind: 'regular' | 'permanent') {
    const setter = side === 'offer' ? setOffering : setLookingFor;
    setter((prev) => {
      const existing = prev.find((s) => s.item.id === item.id && s.kind === kind);
      if (existing) {
        return prev.map((s) =>
          s.uid === existing.uid ? { ...s, quantity: Math.min(20, s.quantity + 1) } : s,
        );
      }
      if (prev.length >= MAX_SLOTS) return prev;
      return [...prev, { uid: `${Date.now()}-${Math.random()}`, item, kind, quantity: 1 }];
    });
    setPickerSide(null);
  }

  function updateQty(side: 'offer' | 'receive', uid: string, delta: number) {
    const setter = side === 'offer' ? setOffering : setLookingFor;
    setter((prev) =>
      prev
        .map((s) => (s.uid === uid ? { ...s, quantity: s.quantity + delta } : s))
        .filter((s) => s.quantity > 0),
    );
  }

  function toggleKind(side: 'offer' | 'receive', uid: string) {
    const setter = side === 'offer' ? setOffering : setLookingFor;
    setter((prev) =>
      prev.map((s) => {
        if (s.uid !== uid) return s;
        if (s.kind === 'regular' && !s.item.value.permanent) return s;
        return { ...s, kind: s.kind === 'regular' ? 'permanent' : 'regular' };
      }),
    );
  }

  function swapSides() {
    setOffering(lookingFor);
    setLookingFor(offering);
  }

  function clearAll() {
    setOffering([]);
    setLookingFor([]);
  }

  function postToBoard() {
    const params = new URLSearchParams();
    if (offering.length) {
      params.set('offer', offering.map((s) => `${s.item.id}:${s.kind}:${s.quantity}`).join(','));
    }
    if (lookingFor.length) {
      params.set('want', lookingFor.map((s) => `${s.item.id}:${s.kind}:${s.quantity}`).join(','));
    }
    router.push(`/trades?${params.toString()}`);
  }

  function renderColumn(side: 'offer' | 'receive', title: string, accent: string, slots: SlotEntry[], total: number) {
    return (
      <div className="panel rounded-2xl p-5 flex flex-col gap-4 min-h-[360px]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-line">
          <div>
            <div className="text-[11px] uppercase tracking-[0.15em] font-semibold" style={{ color: accent }}>
              {side === 'offer' ? 'You Give' : 'You Receive'}
            </div>
            <h2 className="font-display font-bold text-xl text-ink">{title}</h2>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-muted">Total Value</div>
            <div className="font-mono font-bold text-xl text-ink tabular-nums">
              {compactValue(total)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 content-start">
          {slots.map((slot) => {
            const unit = itemEffectiveValue(slot.item, slot.kind);
            return (
              <div
                key={slot.uid}
                className="rounded-xl bg-inset border border-border-line p-3 flex flex-col gap-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <ItemAvatar name={slot.item.name} image={slot.item.image} rarity={slot.item.rarity} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-ink truncate">{slot.item.name}</div>
                    <div className="font-mono text-xs text-gold-text tabular-nums">
                      {compactValue(unit * slot.quantity)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateQty(side, slot.uid, -99)}
                    aria-label="Remove item"
                    className="p-1 text-muted hover:text-sand-text cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-soft)]">
                  <button
                    type="button"
                    onClick={() => toggleKind(side, slot.uid)}
                    disabled={slot.kind === 'regular' && !slot.item.value.permanent}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      slot.kind === 'permanent'
                        ? 'border-[#C49884] bg-[#C49884]/20 text-ink'
                        : 'border-border-line bg-surface text-muted'
                    }`}
                  >
                    {slot.kind === 'permanent' ? 'Perm' : 'Physical'}
                  </button>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-border-line bg-surface">
                    <button
                      type="button"
                      onClick={() => updateQty(side, slot.uid, -1)}
                      className="p-1 text-muted hover:text-ink cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono text-xs w-5 text-center tabular-nums">{slot.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(side, slot.uid, 1)}
                      className="p-1 text-muted hover:text-ink cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {slots.length < MAX_SLOTS && (
            <button
              type="button"
              onClick={() => {
                setPickerQuery('');
                setPickerKind('regular');
                setPickerSide(side);
              }}
              className="rounded-xl border-2 border-dashed border-border-line hover:border-[#A1991C] bg-inset/50 hover:bg-[#A1991C]/8 p-4 min-h-[104px] flex flex-col items-center justify-center gap-1.5 text-muted hover:text-ink transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span className="text-xs font-semibold">Add Item</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <SourceBadge source={initial.source} />
            <span className="text-xs text-muted">
              Margins: ±5% okey-okey • 5–10% Small W/L • 10%+ Big W / Super L
            </span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-ink">
            WFL Trade <span className="text-gold-text">Calculator</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={swapSides}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-line bg-inset text-sm text-ink hover:border-[#A1991C] cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Swap
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-line bg-inset text-sm text-muted hover:text-ink hover:border-[#7C3424] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
          <button
            type="button"
            onClick={postToBoard}
            disabled={!offering.length || !lookingFor.length}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A1991C] text-[#14141C] text-sm font-semibold hover:bg-[#b8af24] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            List Trade
          </button>
        </div>
      </section>

      <section
        className="rounded-2xl p-5 border transition-all"
        style={{ backgroundColor: tone.bg, borderColor: tone.border }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-ink/80">Verdict</div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-ink">
                {result.label}
              </span>
              {totalSum > 0 && (
                <span className="font-mono text-sm px-2.5 py-0.5 rounded-full bg-inset/75 border border-border-line tabular-nums">
                  {result.diff >= 0 ? '+' : ''}
                  {compactValue(Math.abs(result.diff))} ({result.percent >= 0 ? '+' : ''}
                  {result.percent}%)
                </span>
              )}
            </div>
            <p className="text-sm text-ink/85">{result.description}</p>
          </div>

          <div className="w-full md:w-72 space-y-2">
            <div className="flex justify-between text-xs font-mono tabular-nums text-ink/90">
              <span>Offer {offerShare}%</span>
              <span>Receive {100 - offerShare}%</span>
            </div>
            <div className="h-3 rounded-full bg-inset/75 overflow-hidden flex border border-border-line">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${offerShare}%`, backgroundColor: '#C49884' }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${100 - offerShare}%`, backgroundColor: '#90A463' }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-ink/75">
              <span>{withCommas(offerTotal)}</span>
              <span>{withCommas(receiveTotal)}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderColumn('offer', 'Your Offer', '#C49884', offering, offerTotal)}
        {renderColumn('receive', 'Looking For', '#90A463', lookingFor, receiveTotal)}
      </div>

      {pickerSide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop backdrop-blur-sm"
          onClick={() => setPickerSide(null)}
        >
          <div
            className="panel rounded-2xl w-full max-w-2xl max-h-[82vh] flex flex-col border-[#A1991C]/50 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-border-line space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-ink">
                  Add to {pickerSide === 'offer' ? 'Your Offer' : 'Looking For'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPickerSide(null)}
                  className="p-1.5 rounded-lg text-muted hover:text-ink cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    autoFocus
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Search item..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
                  />
                </div>
                <select
                  value={pickerCat}
                  onChange={(e) => setPickerCat(e.target.value as 'All' | ItemCategory)}
                  className="px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink"
                >
                  <option value="All">All</option>
                  <option value="Fruits">Fruits</option>
                  <option value="Skins">Skins</option>
                  <option value="Gamepasses">Gamepasses</option>
                </select>
                <div className="inline-flex rounded-lg border border-border-line bg-inset p-1">
                  <button
                    type="button"
                    onClick={() => setPickerKind('regular')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      pickerKind === 'regular' ? 'bg-[#A1991C] text-[#14141C]' : 'text-muted'
                    }`}
                  >
                    Physical
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerKind('permanent')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      pickerKind === 'permanent' ? 'bg-[#C49884] text-[#14141C]' : 'text-muted'
                    }`}
                  >
                    Perm
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {pickerItems.map((item) => {
                const v = itemEffectiveValue(item, pickerKind);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addItem(pickerSide, item, pickerKind)}
                    className="rounded-xl bg-inset border border-border-line hover:border-[#A1991C] p-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                  >
                    <ItemAvatar name={item.name} image={item.image} rarity={item.rarity} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">{item.name}</div>
                      <div className="font-mono text-[11px] tabular-nums" style={{ color: rarityColor(item.rarity) }}>
                        {compactValue(v)}
                      </div>
                    </div>
                  </button>
                );
              })}
              {pickerItems.length === 0 && (
                <div className="col-span-full py-8 text-center text-sm text-muted">
                  No matching items found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
