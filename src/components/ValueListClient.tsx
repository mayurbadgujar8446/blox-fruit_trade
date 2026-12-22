'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ExternalLink,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ItemAvatar } from '@/components/ItemAvatar';
import { SourceBadge } from '@/components/SourceBadge';
import {
  compactValue,
  demandLabel,
  normalizeQuery,
  rarityColor,
  trendMeta,
  withCommas,
} from '@/lib/format';
import type { BloxItem, ItemCategory, ValuesResponse } from '@/lib/types';

type SortKey = 'value-desc' | 'value-asc' | 'demand-desc' | 'name-asc';
const CATEGORIES: ('All' | ItemCategory)[] = ['All', 'Fruits', 'Skins', 'Gamepasses'];
const RARITIES = ['All', 'Mythical', 'Legendary', 'Rare', 'Uncommon', 'Common', 'Gamepass', 'Limited'];
const TRENDS = ['All', 'overpaid', 'rising', 'stable', 'underpaid', 'dropping'];

export function ValueListClient({ initial }: { initial: ValuesResponse }) {
  const [data, setData] = useState<ValuesResponse>(initial);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState<'All' | ItemCategory>('All');
  const [rarity, setRarity] = useState('All');
  const [trend, setTrend] = useState('All');
  const [mode, setMode] = useState<'regular' | 'permanent'>('regular');
  const [sort, setSort] = useState<SortKey>('value-desc');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<BloxItem | null>(null);

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/values?force=1');
      if (res.ok) {
        const next = (await res.json()) as ValuesResponse;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: data.items.length };
    for (const item of data.items) {
      map[item.category] = (map[item.category] ?? 0) + 1;
    }
    return map;
  }, [data.items]);

  const filtered = useMemo(() => {
    const q = normalizeQuery(query);
    return data.items
      .filter((item) => {
        if (category !== 'All' && item.category !== category) return false;
        if (rarity !== 'All' && item.rarity.toLowerCase() !== rarity.toLowerCase()) return false;
        const t = String((mode === 'permanent' ? item.trend.permanent : item.trend.regular) ?? '').toLowerCase();
        if (trend !== 'All' && t !== trend) return false;
        if (q && !normalizeQuery(item.name).includes(q) && !normalizeQuery(item.type ?? '').includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = (mode === 'permanent' ? a.value.permanent : a.value.regular) ?? -1;
        const vb = (mode === 'permanent' ? b.value.permanent : b.value.regular) ?? -1;
        const da = (mode === 'permanent' ? a.demand.permanent : a.demand.regular) ?? -1;
        const db = (mode === 'permanent' ? b.demand.permanent : b.demand.regular) ?? -1;
        if (sort === 'value-desc') return vb - va;
        if (sort === 'value-asc') return (va < 0 ? Number.MAX_SAFE_INTEGER : va) - (vb < 0 ? Number.MAX_SAFE_INTEGER : vb);
        if (sort === 'demand-desc') return db - da || vb - va;
        return a.name.localeCompare(b.name);
      });
  }, [data.items, category, rarity, trend, mode, sort, query]);

  const topItem = useMemo(() => {
    return [...data.items].sort((a, b) => (b.value.regular ?? -1) - (a.value.regular ?? -1))[0];
  }, [data.items]);

  return (
    <div className="space-y-6">
      {data.announcement && (
        <div className="rounded-xl border border-[#A1991C]/50 bg-[#A1991C]/12 px-4 py-2.5 text-sm text-ink flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-gold-text shrink-0" />
          <span>{data.announcement}</span>
        </div>
      )}

      {/* Hero header */}
      <section className="panel rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <SourceBadge source={data.source} title={data.warning} />
            <span className="text-xs text-muted font-mono tabular-nums">
              {data.items.length} tracked items
            </span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-ink">
            Blox Fruits <span className="text-gold-text">Value List</span>
          </h1>
          <p className="text-sm text-muted">
            Real-time market estimates for physical fruits, permanents, gamepasses, and limited skins.
            {data.warning && (
              <span className="block mt-1 text-xs text-sand-text">{data.warning}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {topItem && (
            <button
              type="button"
              onClick={() => setSelected(topItem)}
              className="flex items-center gap-3 rounded-xl border border-border-line bg-inset/80 px-3.5 py-2.5 hover:border-[#A1991C]/60 transition-colors text-left"
            >
              <ItemAvatar name={topItem.name} image={topItem.image} rarity={topItem.rarity} size="sm" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted">#1 Top Value</div>
                <div className="text-sm font-semibold text-ink flex items-center gap-2">
                  {topItem.name}
                  <span className="font-mono text-xs text-gold-text">
                    {compactValue(topItem.value.regular)}
                  </span>
                </div>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b5ac22] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </section>

      {/* Filters toolbar */}
      <section className="panel rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#83882F]/30 border-[#A1991C]/70 text-ink'
                      : 'bg-inset/60 border-border-line text-muted hover:text-ink hover:border-border-line'
                  }`}
                >
                  {cat}
                  <span className="ml-1.5 font-mono text-xs opacity-75">{counts[cat] ?? 0}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-lg border border-border-line bg-inset p-1 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setMode('regular')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'regular' ? 'bg-[#A1991C] text-[#14141C]' : 'text-muted hover:text-ink'
              }`}
            >
              Physical
            </button>
            <button
              type="button"
              onClick={() => setMode('permanent')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'permanent' ? 'bg-[#C49884] text-[#14141C]' : 'text-muted hover:text-ink'
              }`}
            >
              Permanent
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fruit, gamepass, type..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink placeholder:text-muted/75 focus:outline-none focus:border-[#A1991C]"
            />
          </div>

          <select
            value={rarity}
            onChange={(e) => setRarity(e.target.value)}
            aria-label="Filter by rarity"
            className="px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
          >
            {RARITIES.map((r) => (
              <option key={r} value={r}>
                Rarity: {r}
              </option>
            ))}
          </select>

          <select
            value={trend}
            onChange={(e) => setTrend(e.target.value)}
            aria-label="Filter by trend"
            className="px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
          >
            {TRENDS.map((t) => (
              <option key={t} value={t}>
                Trend: {t === 'All' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort items"
            className="px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
          >
            <option value="value-desc">Sort: Value (High → Low)</option>
            <option value="value-asc">Sort: Value (Low → High)</option>
            <option value="demand-desc">Sort: Highest Demand</option>
            <option value="name-asc">Sort: Name (A → Z)</option>
          </select>
        </div>
      </section>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="panel rounded-2xl p-10 text-center space-y-2">
          <div className="font-display text-lg font-semibold text-ink">No items match your filters</div>
          <p className="text-sm text-muted">Try clearing your search or switching category tabs.</p>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const val = mode === 'permanent' ? item.value.permanent : item.value.regular;
            const dem = mode === 'permanent' ? item.demand.permanent : item.demand.regular;
            const tr = trendMeta(mode === 'permanent' ? item.trend.permanent : item.trend.regular);
            const accent = rarityColor(item.rarity);
            const demPct = dem !== null ? Math.min(100, Math.max(0, dem * 10)) : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="panel panel-hover rounded-2xl p-4 text-left flex flex-col gap-3 cursor-pointer relative overflow-hidden"
              >
                <div
                  className="absolute top-0 left-0 right-0 h-[2px]"
                  style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }}
                />

                <div className="flex items-start gap-3">
                  <ItemAvatar name={item.name} image={item.image} rarity={item.rarity} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                        style={{
                          color: 'var(--text-ink)',
                          borderColor: `${accent}88`,
                          backgroundColor: `${accent}24`,
                        }}
                      >
                        {item.rarity}
                      </span>
                      {item.isOverridden && (
                        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#A1991C]/20 text-gold-text border border-[#A1991C]/40">
                          Edited
                        </span>
                      )}
                    </div>
                    <h2 className="font-display font-semibold text-base text-ink truncate mt-1">
                      {item.name}
                    </h2>
                    <div className="text-xs text-muted truncate">
                      {item.category}
                      {item.type && item.type !== item.category ? ` • ${item.type}` : ''}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-inset/80 border border-[var(--border-soft)] p-2.5">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted">
                      {mode === 'permanent' ? 'Perm Value' : 'Value'}
                    </div>
                    <div className="font-mono font-bold text-base text-ink tabular-nums">
                      {val === null && item.category === 'Skins' && mode === 'regular'
                        ? 'O/C'
                        : compactValue(val)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-muted">Trend</div>
                    <div className="text-xs font-semibold mt-1 inline-flex items-center gap-1" style={{ color: tr.color }}>
                      <span>{tr.symbol}</span>
                      {tr.label}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 mt-auto">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">Demand</span>
                    <span className="font-mono text-ink tabular-nums">{demandLabel(dem)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-inset overflow-hidden border border-[var(--border-soft)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${demPct}%`,
                        backgroundColor: demPct >= 80 ? '#90A463' : demPct >= 50 ? '#A1991C' : '#C49884',
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted pt-1 border-t border-[var(--border-soft)]">
                  <span className="font-mono tabular-nums">
                    {mode === 'regular' && item.value.permanent
                      ? `Perm: ${compactValue(item.value.permanent)}`
                      : item.beliPrice
                        ? `$${compactValue(item.beliPrice)} Beli`
                        : item.robuxPrice
                          ? `${withCommas(item.robuxPrice)} Robux`
                          : 'Tradeable'}
                  </span>
                  <span className="text-gold-text font-medium">Details →</span>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Item Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="panel rounded-2xl w-full max-w-lg p-6 space-y-5 relative shadow-2xl border-[#A1991C]/50"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close details"
              className="absolute top-4 right-4 p-1.5 rounded-lg border border-border-line text-muted hover:text-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-4">
              <ItemAvatar name={selected.name} image={selected.image} rarity={selected.rarity} size="xl" />
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                    style={{
                      borderColor: `${rarityColor(selected.rarity)}aa`,
                      backgroundColor: `${rarityColor(selected.rarity)}26`,
                      color: 'var(--text-ink)',
                    }}
                  >
                    {selected.rarity}
                  </span>
                  <span className="text-xs text-muted">{selected.category}</span>
                </div>
                <h2 className="font-display font-bold text-2xl text-ink truncate">
                  {selected.name}
                </h2>
                {selected.type && (
                  <p className="text-xs text-sand-text">Type: {selected.type}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-inset border border-border-line p-3.5 space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-muted">Regular Value</div>
                <div className="font-mono font-bold text-xl text-gold-text tabular-nums">
                  {selected.value.regular === null && selected.category === 'Skins'
                    ? 'O/C'
                    : compactValue(selected.value.regular)}
                </div>
                <div className="text-xs text-muted flex items-center justify-between">
                  <span>Demand {demandLabel(selected.demand.regular)}</span>
                  <span style={{ color: trendMeta(selected.trend.regular).color }}>
                    {trendMeta(selected.trend.regular).label}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-inset border border-border-line p-3.5 space-y-1">
                <div className="text-[11px] uppercase tracking-wider text-muted">Permanent Value</div>
                <div className="font-mono font-bold text-xl text-sand-text tabular-nums">
                  {compactValue(selected.value.permanent)}
                </div>
                <div className="text-xs text-muted flex items-center justify-between">
                  <span>Demand {demandLabel(selected.demand.permanent)}</span>
                  <span style={{ color: trendMeta(selected.trend.permanent).color }}>
                    {trendMeta(selected.trend.permanent).label}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg bg-inset/70 border border-[var(--border-soft)] p-2.5">
                <div className="text-muted">Beli Price</div>
                <div className="font-mono text-ink font-semibold mt-0.5 tabular-nums">
                  {selected.beliPrice ? `$${withCommas(selected.beliPrice)}` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-inset/70 border border-[var(--border-soft)] p-2.5">
                <div className="text-muted">Robux Price</div>
                <div className="font-mono text-ink font-semibold mt-0.5 tabular-nums">
                  {selected.robuxPrice ? `${withCommas(selected.robuxPrice)} R$` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-inset/70 border border-[var(--border-soft)] p-2.5">
                <div className="text-muted">Tradeable</div>
                <div className="font-semibold mt-0.5" style={{ color: selected.tradeable === false ? 'var(--accent-rust-text)' : 'var(--accent-sage-text)' }}>
                  {selected.tradeable === false ? 'No' : 'Yes'}
                </div>
              </div>
            </div>

            {selected.bestUsedFor && (
              <div className="rounded-xl bg-[#83882F]/14 border border-[#83882F]/40 px-3.5 py-2.5 text-xs">
                <span className="text-sage-text font-semibold uppercase tracking-wider mr-2">Best for</span>
                <span className="text-ink">{selected.bestUsedFor}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <Link
                href={`/calculator?offer=${encodeURIComponent(selected.id)}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b8af24] transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4" />
                Add to Calculator
              </Link>
              {selected.valueUrl && (
                <a
                  href={selected.valueUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-border-line text-sm text-ink hover:border-[#A1991C]/60 transition-colors"
                >
                  Source
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
