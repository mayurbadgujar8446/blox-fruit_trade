'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Flame, RefreshCw, Timer } from 'lucide-react';
import { ItemAvatar } from '@/components/ItemAvatar';
import { SourceBadge } from '@/components/SourceBadge';
import {
  bestFruit,
  compactValue,
  demandLabel,
  formatCountdown,
  notableFruits,
  rarityColor,
  trendMeta,
  ultimateFruits,
  withCommas,
} from '@/lib/format';
import type { StockSide, StockSnapshot } from '@/lib/types';

export function StockClient({ initial }: { initial: StockSnapshot }) {
  const [stock, setStock] = useState<StockSnapshot>(initial);
  const [now, setNow] = useState<number>(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    const MIN_RETRY_MS = 5 * 60 * 1000;
    const RESET_BUFFER_MS = 5_000;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const fetchStock = async () => {
      try {
        const res = await fetch('/api/stock');
        if (res.ok && !cancelled) {
          setStock((await res.json()) as StockSnapshot);
        }
      } catch {
      }
    };

    const getNextReset = () => {
      const candidates = [stock.normal.resetsAt, stock.mirage.resetsAt].filter(
        (v): v is number => typeof v === 'number' && Number.isFinite(v),
      );
      return candidates.length > 0 ? Math.min(...candidates) : Date.now() + MIN_RETRY_MS;
    };

    const scheduleNext = () => {
      if (timer) clearTimeout(timer);
      const nextReset = getNextReset();
      const waitMs = Math.max(MIN_RETRY_MS, nextReset - Date.now() + RESET_BUFFER_MS);
      timer = setTimeout(() => {
        if (!document.hidden) {
          void fetchStock();
        }
      }, Math.min(waitMs, 4 * 60 * 60 * 1000));
    };

    scheduleNext();

    const onVisibility = () => {
      if (document.hidden) return;
      if (Date.now() >= getNextReset()) {
        void fetchStock();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [stock.normal.resetsAt, stock.mirage.resetsAt]);

  async function manualRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/stock?force=1');
      if (res.ok) setStock((await res.json()) as StockSnapshot);
    } finally {
      setRefreshing(false);
    }
  }

  function renderSide(side: StockSide, title: string, subtitle: string, accent: string) {
    const best = bestFruit(side.fruits);
    const notable = notableFruits(side.fruits);
    const ultimates = ultimateFruits(side.fruits);
    const totalValue = side.fruits.reduce((sum, f) => sum + (f.value.regular ?? 0), 0);

    return (
      <div className="panel rounded-2xl p-5 flex flex-col gap-4 relative overflow-hidden">
        <div
          className="absolute top-0 left-0 right-0 h-[3px]"
          style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }}
        />

        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] font-semibold" style={{ color: accent }}>
              {subtitle}
            </div>
            <h2 className="font-display font-bold text-2xl text-ink">{title}</h2>
          </div>

          <div className="text-right rounded-xl bg-inset border border-border-line px-3 py-2 shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-muted flex items-center justify-end gap-1">
              <Timer className="w-3 h-3" />
              Next Reset
            </div>
            <div className="font-mono font-bold text-base text-ink tabular-nums">
              {formatCountdown(side.resetsAt, now)}
            </div>
          </div>
        </div>

        {ultimates.length > 0 && (
          <div className="rounded-xl border border-[#7C3424] bg-[#7C3424]/26 px-3.5 py-2.5 flex items-center gap-2.5 text-sm">
            <Flame className="w-4 h-4 text-sand-text shrink-0" />
            <div>
              <span className="font-semibold text-ink">Ultra-Rare in stock: </span>
              <span className="text-sand-text font-medium">
                {ultimates.map((f) => f.name).join(', ')}
              </span>
            </div>
          </div>
        )}
        {ultimates.length === 0 && notable.length > 0 && (
          <div className="rounded-xl border border-[#A1991C]/65 bg-[#A1991C]/15 px-3.5 py-2.5 flex items-center gap-2.5 text-sm">
            <AlertTriangle className="w-4 h-4 text-gold-text shrink-0" />
            <div>
              <span className="font-semibold text-ink">Notable pick: </span>
              <span className="text-ink/85">{notable.map((f) => f.name).join(', ')}</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg bg-inset/75 border border-[var(--border-soft)] px-3 py-2">
            <span className="text-muted block">Best Fruit</span>
            <span className="font-semibold text-ink">
              {best ? `${best.name} (${best.rarity})` : '—'}
            </span>
          </div>
          <div className="rounded-lg bg-inset/75 border border-[var(--border-soft)] px-3 py-2 text-right">
            <span className="text-muted block">Total Trade Value</span>
            <span className="font-mono font-bold text-gold-text tabular-nums">
              {compactValue(totalValue)}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          {side.fruits.length === 0 ? (
            <div className="rounded-xl bg-inset/60 border border-[var(--border-soft)] p-6 text-center text-sm text-muted">
              No fruits reported in stock.
            </div>
          ) : (
            side.fruits.map((fruit) => {
              const accentColor = rarityColor(fruit.rarity);
              const tr = trendMeta(fruit.trend.regular);
              return (
                <div
                  key={fruit.name}
                  className="rounded-xl bg-inset/90 border border-border-line hover:border-[#A1991C]/50 p-3 flex items-center gap-3 transition-colors"
                >
                  <ItemAvatar name={fruit.name} image={fruit.image} rarity={fruit.rarity} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-semibold text-base text-ink">
                        {fruit.name}
                      </span>
                      {fruit.rarity && (
                        <span
                          className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                          style={{
                            borderColor: `${accentColor}88`,
                            backgroundColor: `${accentColor}24`,
                            color: 'var(--text-ink)',
                          }}
                        >
                          {fruit.rarity}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted mt-0.5 flex-wrap font-mono tabular-nums">
                      {fruit.beliPrice != null && <span>${withCommas(fruit.beliPrice)}</span>}
                      {fruit.demand.regular != null && <span>Demand {demandLabel(fruit.demand.regular)}</span>}
                      {fruit.trend.regular && (
                        <span className="font-sans font-medium" style={{ color: tr.color }}>
                          {tr.symbol} {tr.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-sm text-ink tabular-nums">
                      {compactValue(fruit.value.regular)}
                    </div>
                    {fruit.value.permanent ? (
                      <div className="font-mono text-[11px] text-sand-text tabular-nums">
                        perm {compactValue(fruit.value.permanent)}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <SourceBadge source={stock.source} title={stock.warning} />
            <span className="text-xs text-muted">Auto-refreshes at reset</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-ink">
            Live Dealer <span className="text-gold-text">Stock</span>
          </h1>
          <p className="text-sm text-muted">
            Normal rotates every 4 hours, Mirage Island rotates every 2 hours.
            {stock.warning && (
              <span className="block mt-1 text-xs text-sand-text">{stock.warning}</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={manualRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b8af24] transition-colors disabled:opacity-60 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Stock
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderSide(stock.normal, 'Normal Dealer Stock', 'Every 4 Hours', '#A1991C')}
        {renderSide(stock.mirage, 'Mirage Dealer Stock', 'Every 2 Hours', '#90A463')}
      </div>
    </div>
  );
}
