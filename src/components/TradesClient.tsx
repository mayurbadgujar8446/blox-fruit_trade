'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  LogIn,
  Plus,
  Search,
  ThumbsDown,
  ThumbsUp,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { ItemAvatar } from '@/components/ItemAvatar';
import { authClient } from '@/lib/auth-client';
import { compactValue, itemEffectiveValue, normalizeQuery, timeAgo } from '@/lib/format';
import { evaluateTrade, wflToneColor } from '@/lib/wfl';
import type { BloxItem, TradeListing } from '@/lib/types';

interface SimpleUser {
  id: string;
  name: string;
  email: string;
  isAdmin?: boolean;
}

interface DraftSlot {
  uid: string;
  itemId: string;
  kind: 'regular' | 'permanent';
  quantity: number;
}

function parsePrefill(raw: string | undefined, items: BloxItem[]): DraftSlot[] {
  if (!raw) return [];
  const byId = new Set(items.map((i) => i.id));
  return raw
    .split(',')
    .map((part) => part.trim().split(':'))
    .filter(([id]) => byId.has(id))
    .slice(0, 8)
    .map(([id, kind, qty], idx) => ({
      uid: `pf-${idx}-${id}`,
      itemId: id,
      kind: kind === 'permanent' ? 'permanent' : 'regular',
      quantity: Math.max(1, Math.min(20, Number(qty) || 1)),
    }));
}

export function TradesClient({
  initialListings,
  initialUserVotes = {},
  items,
  initialUser,
  prefillOffer,
  prefillWant,
}: {
  initialListings: TradeListing[];
  initialUserVotes?: Record<string, 'w' | 'f' | 'l'>;
  items: BloxItem[];
  initialUser: SimpleUser | null;
  prefillOffer?: string;
  prefillWant?: string;
}) {
  const { data: sessionData } = authClient.useSession();
  const user: SimpleUser | null = sessionData?.user
    ? {
        id: sessionData.user.id,
        name: sessionData.user.name,
        email: sessionData.user.email,
        isAdmin: initialUser?.id === sessionData.user.id ? initialUser.isAdmin : false,
      }
    : initialUser;

  const hasPrefill = Boolean(prefillOffer || prefillWant);
  const [listings, setListings] = useState<TradeListing[]>(initialListings);
  const [userVotes, setUserVotes] = useState<Record<string, 'w' | 'f' | 'l'>>(initialUserVotes);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(hasPrefill && Boolean(initialUser));
  const [showAuthPrompt, setShowAuthPrompt] = useState(hasPrefill && !initialUser);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [traderName, setTraderName] = useState(initialUser?.name ?? '');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [offerDraft, setOfferDraft] = useState<DraftSlot[]>(() => parsePrefill(prefillOffer, items));
  const [wantDraft, setWantDraft] = useState<DraftSlot[]>(() => parsePrefill(prefillWant, items));
  const [addItemId, setAddItemId] = useState<string>(items[0]?.id ?? '');
  const [addKind, setAddKind] = useState<'regular' | 'permanent'>('regular');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    function onDocMouseDown(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [pickerOpen]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const selectedAddItem = addItemId ? byId.get(addItemId) ?? items[0] : items[0];

  const pickerFilteredItems = useMemo(() => {
    const q = normalizeQuery(pickerSearch);
    return items.filter((item) => {
      if (addKind === 'permanent' && !item.value.permanent) return false;
      if (q && !normalizeQuery(item.name).includes(q)) return false;
      return true;
    });
  }, [items, pickerSearch, addKind]);

  const currentNextUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (prefillOffer) params.set('offer', prefillOffer);
    if (prefillWant) params.set('want', prefillWant);
    const qs = params.toString();
    return qs ? `/trades?${qs}` : '/trades';
  }, [prefillOffer, prefillWant]);

  const draftOfferTotal = offerDraft.reduce((sum, s) => {
    const it = byId.get(s.itemId);
    return sum + (it ? itemEffectiveValue(it, s.kind) * s.quantity : 0);
  }, 0);
  const draftWantTotal = wantDraft.reduce((sum, s) => {
    const it = byId.get(s.itemId);
    return sum + (it ? itemEffectiveValue(it, s.kind) * s.quantity : 0);
  }, 0);
  const draftWfl = evaluateTrade(draftOfferTotal, draftWantTotal);

  const filtered = useMemo(() => {
    const q = normalizeQuery(search);
    return listings.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        l.traderName,
        l.note,
        ...l.offering.map((s) => s.name),
        ...l.lookingFor.map((s) => s.name),
      ].join(' ');
      return normalizeQuery(hay).includes(q);
    });
  }, [listings, statusFilter, search]);

  function openPostModal() {
    if (!user) {
      setShowAuthPrompt(true);
      return;
    }
    if (!traderName) setTraderName(user.name);
    setError('');
    setShowModal(true);
  }

  function addDraftSlot(side: 'offer' | 'want') {
    if (!addItemId) return;
    const item = byId.get(addItemId);
    if (!item) return;
    const kind = addKind === 'permanent' && item.value.permanent ? 'permanent' : 'regular';
    const setter = side === 'offer' ? setOfferDraft : setWantDraft;
    setter((prev) => {
      if (prev.length >= 8) return prev;
      const existing = prev.find((s) => s.itemId === item.id && s.kind === kind);
      if (existing) {
        return prev.map((s) => (s.uid === existing.uid ? { ...s, quantity: Math.min(20, s.quantity + 1) } : s));
      }
      return [...prev, { uid: `${Date.now()}-${Math.random()}`, itemId: item.id, kind, quantity: 1 }];
    });
  }

  async function submitListing(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/trades', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          traderName: traderName || user?.name || '',
          contact,
          note,
          offering: offerDraft.map((s) => ({ itemId: s.itemId, kind: s.kind, quantity: s.quantity })),
          lookingFor: wantDraft.map((s) => ({ itemId: s.itemId, kind: s.kind, quantity: s.quantity })),
        }),
      });
      const json = (await res.json()) as { listing?: TradeListing; error?: string };
      if (res.status === 401) {
        setShowModal(false);
        setShowAuthPrompt(true);
        return;
      }
      if (!res.ok || !json.listing) {
        setError(json.error ?? 'Could not post trade listing.');
        return;
      }
      setListings((prev) => [json.listing!, ...prev]);
      setContact('');
      setNote('');
      setOfferDraft([]);
      setWantDraft([]);
      setShowModal(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function castVote(id: string, vote: 'w' | 'f' | 'l') {
    if (userVotes[id] || votingId === id) return;
    setVotingId(id);
    try {
      const res = await fetch(`/api/trades/${encodeURIComponent(id)}/vote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ vote }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        votes?: { w: number; f: number; l: number };
        userVote?: 'w' | 'f' | 'l';
      };
      if (data.votes) {
        setListings((prev) => prev.map((l) => (l.id === id ? { ...l, votes: data.votes! } : l)));
      }
      if (res.ok || res.status === 409) {
        const chosen = data.userVote ?? vote;
        setUserVotes((prev) => ({ ...prev, [id]: chosen }));
      }
    } finally {
      setVotingId((prev) => (prev === id ? null : prev));
    }
  }

  async function toggleOwnStatus(listing: TradeListing) {
    const next = listing.status === 'open' ? 'closed' : 'open';
    const res = await fetch(`/api/trades/${encodeURIComponent(listing.id)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      setListings((prev) => prev.map((l) => (l.id === listing.id ? { ...l, status: next } : l)));
    }
  }

  async function deleteOwnListing(id: string) {
    const res = await fetch(`/api/trades/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      setListings((prev) => prev.filter((l) => l.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-ink">
            Trade <span className="text-gold-text">Listings</span>
          </h1>
          <p className="text-sm text-muted">
            Browse offers and vote W / F / L freely. Sign in to post and manage your own trades.
          </p>
        </div>
        <button
          type="button"
          onClick={openPostModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b8af24] transition-colors self-start sm:self-auto cursor-pointer"
        >
          {user ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          Post Trade Listing
        </button>
      </section>

      <section className="panel rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trader or fruit name..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'open', 'closed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                statusFilter === s
                  ? 'bg-[#83882F]/30 border-[#A1991C]/70 text-ink'
                  : 'bg-inset border-border-line text-muted hover:text-ink'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="panel rounded-2xl p-10 text-center text-sm text-muted">
            No trade listings match your filter. Post the first one!
          </div>
        ) : (
          filtered.map((listing) => {
            const tone = wflToneColor(listing.verdict);
            const isOwner = Boolean(user && listing.ownerId && listing.ownerId === user.id);
            const canManage = isOwner || Boolean(user?.isAdmin);
            return (
              <article key={listing.id} className="panel rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-display font-bold text-base text-ink">
                      {listing.traderName}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-inset border border-border-line text-sand-text font-mono">
                      {listing.contact}
                    </span>
                    <span
                      className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border font-semibold"
                      style={
                        listing.status === 'open'
                          ? { borderColor: '#90A463', color: 'var(--accent-sage-text)', backgroundColor: 'rgba(144,164,99,0.16)' }
                          : { borderColor: 'var(--border-line)', color: 'var(--text-muted)', backgroundColor: 'rgba(156,164,156,0.16)' }
                      }
                    >
                      {listing.status}
                    </span>
                    {isOwner && (
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-[#A1991C]/50 bg-[#A1991C]/15 text-gold-text font-semibold">
                        Yours
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-bold px-2.5 py-1 rounded-full border"
                      style={{ color: tone.text, backgroundColor: tone.bg, borderColor: tone.border }}
                    >
                      {listing.verdict} ({listing.diffPercent >= 0 ? '+' : ''}
                      {listing.diffPercent}%)
                    </span>
                    <span className="text-xs text-muted font-mono">
                      {timeAgo(listing.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
                  <div className="rounded-xl bg-inset border border-border-line p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="uppercase tracking-wider font-semibold text-sand-text">Offering</span>
                      <span className="font-mono font-bold text-ink tabular-nums">
                        {compactValue(listing.offeringTotal)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {listing.offering.map((s, idx) => (
                        <div
                          key={`${s.itemId}-${idx}`}
                          className="flex items-center gap-2 rounded-lg bg-surface border border-border-line px-2.5 py-1.5"
                        >
                          <ItemAvatar name={s.name} image={s.image} rarity={s.rarity} size="sm" />
                          <div className="text-xs leading-tight">
                            <div className="font-semibold text-ink">
                              {s.quantity > 1 ? `${s.quantity}× ` : ''}
                              {s.name}
                            </div>
                            <div className="text-[10px] text-muted">
                              {s.kind === 'permanent' ? 'Perm • ' : ''}
                              {compactValue(s.unitValue * s.quantity)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="hidden md:flex items-center justify-center w-9 h-9 rounded-full border border-border-line bg-surface text-gold-text">
                    <ArrowRight className="w-4 h-4" />
                  </div>

                  <div className="rounded-xl bg-inset border border-border-line p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="uppercase tracking-wider font-semibold text-sage-text">Looking For</span>
                      <span className="font-mono font-bold text-ink tabular-nums">
                        {compactValue(listing.lookingForTotal)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {listing.lookingFor.map((s, idx) => (
                        <div
                          key={`${s.itemId}-${idx}`}
                          className="flex items-center gap-2 rounded-lg bg-surface border border-border-line px-2.5 py-1.5"
                        >
                          <ItemAvatar name={s.name} image={s.image} rarity={s.rarity} size="sm" />
                          <div className="text-xs leading-tight">
                            <div className="font-semibold text-ink">
                              {s.quantity > 1 ? `${s.quantity}× ` : ''}
                              {s.name}
                            </div>
                            <div className="text-[10px] text-muted">
                              {s.kind === 'permanent' ? 'Perm • ' : ''}
                              {compactValue(s.unitValue * s.quantity)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-soft)]">
                  <p className="text-xs text-muted italic">
                    {listing.note || 'No extra note provided.'}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleOwnStatus(listing)}
                          className="px-2.5 py-1 rounded-lg text-xs border border-border-line bg-surface hover:border-[#A1991C] text-ink cursor-pointer"
                        >
                          {listing.status === 'open' ? 'Close' : 'Reopen'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOwnListing(listing.id)}
                          title="Delete listing"
                          className="p-1.5 rounded-lg border border-[#7C3424]/70 bg-[#7C3424]/18 text-sand-text hover:text-ink cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {(() => {
                      const myVote = userVotes[listing.id];
                      const locked = Boolean(myVote) || votingId === listing.id;
                      const voteBtnClass = (
                        choice: 'w' | 'f' | 'l',
                        idle: string,
                        picked: string,
                      ) => {
                        if (myVote === choice) return `${picked} cursor-default`;
                        if (myVote) return `${idle} opacity-45 cursor-not-allowed`;
                        return `${idle} cursor-pointer`;
                      };
                      const voteTitle = (choice: 'w' | 'f' | 'l') =>
                        myVote === choice
                          ? `You voted ${choice.toUpperCase()}`
                          : myVote
                            ? `Already voted ${myVote.toUpperCase()}`
                            : `Vote ${choice.toUpperCase()}`;
                      return (
                        <>
                          <button
                            type="button"
                            disabled={locked}
                            aria-pressed={myVote === 'w'}
                            title={voteTitle('w')}
                            onClick={() => castVote(listing.id, 'w')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition-colors ${voteBtnClass(
                              'w',
                              'border-[#90A463]/50 bg-[#90A463]/14 text-ink hover:bg-[#90A463]/28',
                              'border-[#90A463] bg-[#90A463]/38 text-ink font-semibold ring-1 ring-[#90A463]/60',
                            )}`}
                          >
                            {myVote === 'w' ? (
                              <Check className="w-3.5 h-3.5 text-sage-text" />
                            ) : (
                              <ThumbsUp className="w-3.5 h-3.5 text-sage-text" />
                            )}
                            W <span className="font-mono">{listing.votes.w}</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            aria-pressed={myVote === 'f'}
                            title={voteTitle('f')}
                            onClick={() => castVote(listing.id, 'f')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition-colors ${voteBtnClass(
                              'f',
                              'border-[#A1991C]/50 bg-[#A1991C]/14 text-ink hover:bg-[#A1991C]/28',
                              'border-[#A1991C] bg-[#A1991C]/35 text-ink font-semibold ring-1 ring-[#A1991C]/60',
                            )}`}
                          >
                            {myVote === 'f' ? (
                              <Check className="w-3.5 h-3.5 text-gold-text" />
                            ) : (
                              <Scale className="w-3.5 h-3.5 text-gold-text" />
                            )}
                            F <span className="font-mono">{listing.votes.f}</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            aria-pressed={myVote === 'l'}
                            title={voteTitle('l')}
                            onClick={() => castVote(listing.id, 'l')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition-colors ${voteBtnClass(
                              'l',
                              'border-[#7C3424]/70 bg-[#7C3424]/22 text-ink hover:bg-[#7C3424]/38',
                              'border-[#7C3424] bg-[#7C3424]/45 text-ink font-semibold ring-1 ring-[#7C3424]/70',
                            )}`}
                          >
                            {myVote === 'l' ? (
                              <Check className="w-3.5 h-3.5 text-sand-text" />
                            ) : (
                              <ThumbsDown className="w-3.5 h-3.5 text-sand-text" />
                            )}
                            L <span className="font-mono">{listing.votes.l}</span>
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {showAuthPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop backdrop-blur-sm"
          onClick={() => setShowAuthPrompt(false)}
        >
          <div
            className="panel rounded-2xl w-full max-w-md p-6 space-y-4 border-[#A1991C]/50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#A1991C]/20 border border-[#A1991C]/55 flex items-center justify-center shrink-0">
                  <LogIn className="w-5 h-5 text-gold-text" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg text-ink">Sign in to post trades</h2>
                  <p className="text-xs text-muted">
                    Only signed-in users can publish trade listings.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthPrompt(false)}
                className="p-1 rounded-lg text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-muted">
              Values, calculator, live stock, browsing, and W/F/L voting are completely free without an account.
              {hasPrefill && ' Your selected calculator items will be saved when you return.'}
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href={`/sign-in?next=${encodeURIComponent(currentNextUrl)}`}
                className="inline-flex items-center justify-center py-2.5 rounded-xl border border-border-line bg-inset text-sm font-semibold text-ink hover:border-[#A1991C]"
              >
                Sign In
              </Link>
              <Link
                href={`/sign-up?next=${encodeURIComponent(currentNextUrl)}`}
                className="inline-flex items-center justify-center py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] text-sm font-semibold hover:bg-[#b8af24]"
              >
                Sign Up
              </Link>
            </div>
          </div>
        </div>
      )}

      {showModal && user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={submitListing}
            onClick={(e) => e.stopPropagation()}
            className="panel rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 space-y-4 border-[#A1991C]/50"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl text-ink">Post a Trade Listing</h2>
                <p className="text-xs text-muted">Posting as {user.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-[#7C3424] bg-[#7C3424]/25 px-3 py-2 text-xs text-ink">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={traderName}
                onChange={(e) => setTraderName(e.target.value)}
                placeholder="Your display name"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
              />
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Discord or Roblox username"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
              />
            </div>

            <div className="rounded-xl bg-inset border border-border-line p-3 space-y-2.5">
              <div className="text-xs font-semibold text-muted uppercase tracking-wider">Add Items</div>
              <div className="flex flex-wrap items-center gap-2">
                <div ref={pickerRef} className="relative flex-1 min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen((v) => !v);
                      setPickerSearch('');
                    }}
                    className="w-full h-10 px-2.5 rounded-lg bg-surface border border-border-line hover:border-[#A1991C] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    {selectedAddItem ? (
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <ItemAvatar
                          name={selectedAddItem.name}
                          image={selectedAddItem.image}
                          rarity={selectedAddItem.rarity}
                          size="sm"
                          className="!w-7 !h-7 !rounded-md shrink-0"
                        />
                        <span className="text-xs font-semibold text-ink truncate">
                          {selectedAddItem.name}
                        </span>
                        <span className="ml-auto shrink-0 font-mono text-[11px] font-semibold text-gold-text tabular-nums bg-inset border border-border-line px-1.5 h-7 inline-flex items-center rounded-md">
                          {compactValue(
                            itemEffectiveValue(
                              selectedAddItem,
                              addKind === 'permanent' && selectedAddItem.value.permanent
                                ? 'permanent'
                                : 'regular',
                            ),
                          )}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">Select item...</span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-muted shrink-0 transition-transform ${
                        pickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {pickerOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl bg-surface border border-border-line shadow-xl overflow-hidden">
                      <div className="p-2 border-b border-border-line bg-inset/60">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            autoFocus
                            value={pickerSearch}
                            onChange={(e) => setPickerSearch(e.target.value)}
                            placeholder="Search item..."
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-surface border border-border-line text-xs text-ink placeholder:text-muted/75 focus:outline-none focus:border-[#A1991C]"
                          />
                        </div>
                      </div>
                      <div className="max-h-56 overflow-y-auto p-1.5 space-y-1">
                        {pickerFilteredItems.map((item) => {
                          const active = selectedAddItem?.id === item.id;
                          const effKind =
                            addKind === 'permanent' && item.value.permanent
                              ? 'permanent'
                              : 'regular';
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setAddItemId(item.id);
                                setPickerOpen(false);
                              }}
                              className={`w-full px-2 py-1.5 rounded-lg flex items-center gap-2 text-left transition-colors cursor-pointer border ${
                                active
                                  ? 'bg-[#A1991C]/15 border-[#A1991C]/60'
                                  : 'bg-transparent border-transparent hover:bg-inset hover:border-border-line'
                              }`}
                            >
                              <ItemAvatar
                                name={item.name}
                                image={item.image}
                                rarity={item.rarity}
                                size="sm"
                                className="!w-7 !h-7 !rounded-md shrink-0"
                              />
                              <span className="text-xs font-medium text-ink truncate flex-1">
                                {item.name}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] font-semibold text-gold-text tabular-nums bg-inset border border-border-line px-1.5 h-7 min-w-[50px] inline-flex items-center justify-center rounded-md">
                                {compactValue(itemEffectiveValue(item, effKind))}
                              </span>
                            </button>
                          );
                        })}
                        {pickerFilteredItems.length === 0 && (
                          <div className="py-4 text-center text-xs text-muted">
                            No items found.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <select
                  value={addKind}
                  onChange={(e) => {
                    const nextKind = e.target.value as 'regular' | 'permanent';
                    setAddKind(nextKind);
                    if (nextKind === 'permanent' && !selectedAddItem?.value.permanent) {
                      const firstPerm = items.find((i) => Boolean(i.value.permanent));
                      if (firstPerm) setAddItemId(firstPerm.id);
                    }
                  }}
                  className="h-10 px-3 rounded-lg bg-surface border border-border-line text-xs font-medium text-ink"
                >
                  <option value="regular">Physical</option>
                  <option value="permanent">Permanent</option>
                </select>
                <button
                  type="button"
                  onClick={() => addDraftSlot('offer')}
                  className="h-10 px-3 rounded-lg bg-[#C49884]/25 border border-[#C49884]/60 text-xs font-semibold text-ink hover:bg-[#C49884]/35 cursor-pointer"
                >
                  + Offer
                </button>
                <button
                  type="button"
                  onClick={() => addDraftSlot('want')}
                  className="h-10 px-3 rounded-lg bg-[#90A463]/25 border border-[#90A463]/60 text-xs font-semibold text-ink hover:bg-[#90A463]/35 cursor-pointer"
                >
                  + Want
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-inset border border-border-line p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-sand-text">Offering</span>
                  <span className="font-mono">{compactValue(draftOfferTotal)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {offerDraft.map((s) => {
                    const it = byId.get(s.itemId);
                    const val = it ? itemEffectiveValue(it, s.kind) * s.quantity : 0;
                    return (
                      <button
                        key={s.uid}
                        type="button"
                        onClick={() => setOfferDraft((p) => p.filter((x) => x.uid !== s.uid))}
                        title={`Remove ${it?.name ?? 'item'}`}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-lg bg-surface border border-border-line hover:border-[#7C3424] cursor-pointer transition-colors"
                      >
                        <ItemAvatar
                          name={it?.name ?? s.itemId}
                          image={it?.image}
                          rarity={it?.rarity}
                          size="sm"
                          className="!w-7 !h-7 !rounded-md shrink-0"
                        />
                        <span className="font-mono text-[11px] font-semibold text-gold-text tabular-nums bg-inset border border-border-line px-1.5 h-7 inline-flex items-center rounded-md shrink-0">
                          {compactValue(val)}
                        </span>
                        <span className="text-[11px] font-medium text-ink max-w-[96px] truncate">
                          {s.quantity > 1 ? `${s.quantity}× ` : ''}
                          {it?.name}
                          {s.kind === 'permanent' ? ' · Perm' : ''}
                        </span>
                        <X className="w-3 h-3 text-muted shrink-0" />
                      </button>
                    );
                  })}
                  {!offerDraft.length && <span className="text-xs text-muted">Empty</span>}
                </div>
              </div>

              <div className="rounded-xl bg-inset border border-border-line p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-sage-text">Looking For</span>
                  <span className="font-mono">{compactValue(draftWantTotal)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {wantDraft.map((s) => {
                    const it = byId.get(s.itemId);
                    const val = it ? itemEffectiveValue(it, s.kind) * s.quantity : 0;
                    return (
                      <button
                        key={s.uid}
                        type="button"
                        onClick={() => setWantDraft((p) => p.filter((x) => x.uid !== s.uid))}
                        title={`Remove ${it?.name ?? 'item'}`}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-lg bg-surface border border-border-line hover:border-[#7C3424] cursor-pointer transition-colors"
                      >
                        <ItemAvatar
                          name={it?.name ?? s.itemId}
                          image={it?.image}
                          rarity={it?.rarity}
                          size="sm"
                          className="!w-7 !h-7 !rounded-md shrink-0"
                        />
                        <span className="font-mono text-[11px] font-semibold text-gold-text tabular-nums bg-inset border border-border-line px-1.5 h-7 inline-flex items-center rounded-md shrink-0">
                          {compactValue(val)}
                        </span>
                        <span className="text-[11px] font-medium text-ink max-w-[96px] truncate">
                          {s.quantity > 1 ? `${s.quantity}× ` : ''}
                          {it?.name}
                          {s.kind === 'permanent' ? ' · Perm' : ''}
                        </span>
                        <X className="w-3 h-3 text-muted shrink-0" />
                      </button>
                    );
                  })}
                  {!wantDraft.length && <span className="text-xs text-muted">Empty</span>}
                </div>
              </div>
            </div>

            <div className="text-xs text-muted flex items-center justify-between px-1">
              <span>Auto WFL Verdict:</span>
              <span className="font-semibold text-ink">
                {draftWfl.label} ({draftWfl.percent >= 0 ? '+' : ''}
                {draftWfl.percent}%)
              </span>
            </div>

            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note (e.g., Sea 2/3, fast trade, adds welcome)..."
              className="w-full px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b8af24] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Posting...' : 'Publish Trade Listing'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
