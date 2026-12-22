'use client';

import { useEffect, useState } from 'react';
import {
  Edit3,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SourceBadge } from '@/components/SourceBadge';
import { compactValue, normalizeQuery } from '@/lib/format';
import type {
  AppSettings,
  BloxItem,
  ItemCategory,
  ItemOverride,
  ManualStockOverride,
  TradeListing,
  ValuesResponse,
} from '@/lib/types';

interface AdminPayload {
  values: ValuesResponse;
  overrides: Record<string, ItemOverride>;
  listings: TradeListing[];
  manualStock: ManualStockOverride;
  settings: AppSettings;
}

type Tab = 'items' | 'trades' | 'stock' | 'settings';

export function AdminClient({ initialAuthenticated }: { initialAuthenticated: boolean }) {
  const [authed, setAuthed] = useState(initialAuthenticated);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState<Tab>('items');
  const [data, setData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');

  // Edit/Add item modal
  const [editing, setEditing] = useState<{
    id?: string;
    isCustom?: boolean;
    name: string;
    category: ItemCategory;
    rarity: string;
    regValue: string;
    permValue: string;
    regDemand: string;
    regTrend: string;
    image: string;
    bestUsedFor: string;
    hidden: boolean;
  } | null>(null);

  // Stock & settings draft
  const [normalCsv, setNormalCsv] = useState('');
  const [mirageCsv, setMirageCsv] = useState('');
  const [manualStockEnabled, setManualStockEnabled] = useState(false);
  const [proxyEnabled, setProxyEnabled] = useState(true);
  const [announcement, setAnnouncement] = useState('');

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  }

  async function loadAdminData() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/data');
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as AdminPayload;
        setData(json);
        setNormalCsv(json.manualStock.normalNames.join(', '));
        setMirageCsv(json.manualStock.mirageNames.join(', '));
        setManualStockEnabled(json.manualStock.enabled);
        setProxyEnabled(json.settings.proxyEnabled);
        setAnnouncement(json.settings.announcement);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authed) void loadAdminData();
  }, [authed]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setLoginError(json.error ?? 'Invalid password.');
      return;
    }
    setPassword('');
    setAuthed(true);
  }

  async function logout() {
    await fetch('/api/admin/login', { method: 'DELETE' });
    setAuthed(false);
    setData(null);
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch('/api/admin/override', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(editing),
    });
    if (res.ok) {
      setEditing(null);
      await loadAdminData();
      flash('Item saved successfully.');
    }
  }

  async function revertItem(id: string) {
    const res = await fetch(`/api/admin/override?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadAdminData();
      flash('Item reverted to upstream data.');
    }
  }

  async function toggleTradeStatus(l: TradeListing) {
    const next = l.status === 'open' ? 'closed' : 'open';
    const res = await fetch(`/api/trades/${encodeURIComponent(l.id)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      await loadAdminData();
      flash(`Listing marked ${next}.`);
    }
  }

  async function deleteTrade(id: string) {
    const res = await fetch(`/api/trades/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAdminData();
      flash('Listing deleted.');
    }
  }

  async function saveStockAndSettings() {
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        proxyEnabled,
        announcement,
        manualStock: {
          enabled: manualStockEnabled,
          normalNames: normalCsv.split(',').map((s) => s.trim()).filter(Boolean),
          mirageNames: mirageCsv.split(',').map((s) => s.trim()).filter(Boolean),
        },
      }),
    });
    if (res.ok) {
      await loadAdminData();
      flash('Settings & stock override saved.');
    }
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto mt-10 panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#A1991C]/18 border border-[#A1991C]/50 flex items-center justify-center">
            <Lock className="w-5 h-5 text-gold-text" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl text-ink">Admin Panel</h1>
            <p className="text-xs text-muted">Sign in to manage values, stock, and listings.</p>
          </div>
        </div>

        {loginError && (
          <div className="rounded-lg border border-[#7C3424] bg-[#7C3424]/25 px-3 py-2 text-xs text-ink">
            {loginError}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            className="w-full px-3.5 py-2.5 rounded-xl bg-inset border border-border-line text-sm text-ink focus:outline-none focus:border-[#A1991C]"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b8af24] cursor-pointer"
          >
            Sign In
          </button>
        </form>

        <p className="text-[11px] text-muted">
          Set <code className="text-sand-text">ADMIN_PASSWORD</code> in <code className="text-sand-text">.env.local</code> before deploying. Default local password: <code className="text-ink">admin123</code>.
        </p>
      </div>
    );
  }

  const filteredItems = (data?.values.items ?? []).filter((item) =>
    normalizeQuery(item.name).includes(normalizeQuery(search)),
  );

  function openEdit(item: BloxItem) {
    setEditing({
      id: item.id,
      isCustom: Boolean(data?.overrides[item.id]?.isCustom),
      name: item.name,
      category: item.category,
      rarity: item.rarity,
      regValue: item.value.regular?.toString() ?? '',
      permValue: item.value.permanent?.toString() ?? '',
      regDemand: item.demand.regular?.toString() ?? '',
      regTrend: item.trend.regular ?? 'stable',
      image: item.image ?? '',
      bestUsedFor: item.bestUsedFor ?? '',
      hidden: Boolean(item.hidden),
    });
  }

  return (
    <div className="space-y-6">
      <section className="panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-gold-text" />
            <span className="text-xs uppercase tracking-[0.14em] text-gold-text font-semibold">
              Blox Fruit Trade Control
            </span>
            {data && <SourceBadge source={data.values.source} />}
          </div>
          <h1 className="font-display font-bold text-2xl text-ink">Admin Panel</h1>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-line bg-inset text-sm text-muted hover:text-ink self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </section>

      {toast && (
        <div className="rounded-xl border border-[#90A463] bg-[#90A463]/20 px-4 py-2.5 text-sm text-ink">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['items', `Values (${data?.values.items.length ?? 0})`],
            ['trades', `Listings (${data?.listings.length ?? 0})`],
            ['stock', 'Manual Stock'],
            ['settings', 'Settings'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer ${
              tab === id
                ? 'bg-[#A1991C] text-[#14141C] border-[#A1991C]'
                : 'bg-surface text-muted border-border-line hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="panel rounded-2xl p-8 text-center text-sm text-muted">Loading admin data…</div>
      ) : null}

      {/* Values Tab */}
      {data && tab === 'items' && (
        <div className="panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter items..."
              className="flex-1 max-w-sm px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink"
            />
            <button
              type="button"
              onClick={() =>
                setEditing({
                  isCustom: true,
                  name: '',
                  category: 'Fruits',
                  rarity: 'Mythical',
                  regValue: '0',
                  permValue: '',
                  regDemand: '5',
                  regTrend: 'stable',
                  image: '',
                  bestUsedFor: '',
                  hidden: false,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Custom Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-muted border-b border-border-line">
                <tr>
                  <th className="py-2.5 pr-4">Item</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Value</th>
                  <th className="py-2.5 pr-4">Perm</th>
                  <th className="py-2.5 pr-4">Demand</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {filteredItems.map((item) => {
                  const hasOverride = Boolean(data.overrides[item.id]);
                  return (
                    <tr key={item.id} className={item.hidden ? 'opacity-50' : undefined}>
                      <td className="py-2.5 pr-4 font-medium text-ink">{item.name}</td>
                      <td className="py-2.5 pr-4 text-muted">{item.category}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">{compactValue(item.value.regular)}</td>
                      <td className="py-2.5 pr-4 font-mono text-sand-text tabular-nums">
                        {compactValue(item.value.permanent)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono">{item.demand.regular ?? '—'}/10</td>
                      <td className="py-2.5 pr-4 text-xs">
                        {item.hidden ? (
                          <span className="text-[var(--accent-rust-text)]">Hidden</span>
                        ) : hasOverride ? (
                          <span className="text-gold-text">Overridden</span>
                        ) : (
                          <span className="text-muted">Upstream</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border-line hover:border-[#A1991C] text-xs cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {hasOverride && (
                          <button
                            type="button"
                            onClick={() => revertItem(item.id)}
                            title="Revert override"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border-line hover:border-[#C49884] text-xs text-muted hover:text-ink cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Trades Tab */}
      {data && tab === 'trades' && (
        <div className="panel rounded-2xl p-5 space-y-3">
          {data.listings.length === 0 ? (
            <div className="text-sm text-muted py-6 text-center">No trade listings yet.</div>
          ) : (
            data.listings.map((l) => (
              <div
                key={l.id}
                className="rounded-xl bg-inset border border-border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-ink">{l.traderName}</span>
                    <span className="text-xs text-sand-text font-mono">{l.contact}</span>
                    <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-surface border border-border-line text-muted">
                      {l.status}
                    </span>
                  </div>
                  <div className="text-xs text-muted">
                    {l.offering.map((s) => `${s.quantity}× ${s.name}`).join(', ')} →{' '}
                    {l.lookingFor.map((s) => `${s.quantity}× ${s.name}`).join(', ')} ({l.verdict})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleTradeStatus(l)}
                    className="px-3 py-1.5 rounded-lg border border-border-line hover:border-[#A1991C] text-xs cursor-pointer"
                  >
                    {l.status === 'open' ? 'Close' : 'Reopen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTrade(l.id)}
                    className="p-1.5 rounded-lg border border-[#7C3424]/70 bg-[#7C3424]/20 text-sand-text hover:text-ink cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Manual Stock Tab */}
      {data && tab === 'stock' && (
        <div className="panel rounded-2xl p-5 space-y-4 max-w-2xl">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={manualStockEnabled}
              onChange={(e) => setManualStockEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#A1991C]"
            />
            <span className="text-sm font-semibold text-ink">
              Use Manual Stock Override instead of upstream proxy
            </span>
          </label>

          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-muted">
              Normal Dealer Fruits (comma separated)
            </label>
            <input
              type="text"
              value={normalCsv}
              onChange={(e) => setNormalCsv(e.target.value)}
              placeholder="Rocket, Flame, Ice, Light, Buddha"
              className="w-full px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-muted">
              Mirage Dealer Fruits (comma separated)
            </label>
            <input
              type="text"
              value={mirageCsv}
              onChange={(e) => setMirageCsv(e.target.value)}
              placeholder="Rocket, Ice, Magma, Rumble, Dough, Portal"
              className="w-full px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink"
            />
          </div>

          <button
            type="button"
            onClick={saveStockAndSettings}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Stock Override
          </button>
        </div>
      )}

      {/* Settings Tab */}
      {data && tab === 'settings' && (
        <div className="panel rounded-2xl p-5 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Settings className="w-4 h-4 text-gold-text" />
            Proxy & Site Banner
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={proxyEnabled}
              onChange={(e) => setProxyEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#A1991C]"
            />
            <span className="text-sm text-ink">
              Enable live upstream proxy (`bloxfruitsvalues.com`)
            </span>
          </label>

          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-muted">
              Top Announcement Banner (shown on Value List)
            </label>
            <input
              type="text"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="e.g., Update values refreshed! Check Dragon & Kitsune demand."
              className="w-full px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink"
            />
          </div>

          <button
            type="button"
            onClick={saveStockAndSettings}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      )}

      {/* Edit / Add Item Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop backdrop-blur-sm"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={saveItem}
            onClick={(e) => e.stopPropagation()}
            className="panel rounded-2xl w-full max-w-lg p-6 space-y-4 border-[#A1991C]/50 max-h-[88vh] overflow-y-auto"
          >
            <h2 className="font-display font-bold text-xl text-ink">
              {editing.id ? `Edit ${editing.name}` : 'Add Custom Item'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Item name"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              />
              <select
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value as ItemCategory })}
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              >
                <option value="Fruits">Fruits</option>
                <option value="Skins">Skins</option>
                <option value="Gamepasses">Gamepasses</option>
                <option value="Limiteds">Limiteds</option>
                <option value="Other">Other</option>
              </select>
              <select
                value={editing.rarity}
                onChange={(e) => setEditing({ ...editing, rarity: e.target.value })}
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              >
                <option value="Common">Common</option>
                <option value="Uncommon">Uncommon</option>
                <option value="Rare">Rare</option>
                <option value="Legendary">Legendary</option>
                <option value="Mythical">Mythical</option>
                <option value="Gamepass">Gamepass</option>
                <option value="Limited">Limited</option>
              </select>
              <select
                value={editing.regTrend}
                onChange={(e) => setEditing({ ...editing, regTrend: e.target.value })}
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              >
                <option value="stable">Stable</option>
                <option value="overpaid">Overpaid</option>
                <option value="rising">Rising</option>
                <option value="underpaid">Underpaid</option>
                <option value="dropping">Dropping</option>
              </select>
              <input
                type="number"
                value={editing.regValue}
                onChange={(e) => setEditing({ ...editing, regValue: e.target.value })}
                placeholder="Regular value (e.g. 235000000)"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              />
              <input
                type="number"
                value={editing.permValue}
                onChange={(e) => setEditing({ ...editing, permValue: e.target.value })}
                placeholder="Perm value (optional)"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              />
              <input
                type="number"
                min={0}
                max={10}
                value={editing.regDemand}
                onChange={(e) => setEditing({ ...editing, regDemand: e.target.value })}
                placeholder="Demand (0-10)"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              />
              <input
                type="text"
                value={editing.bestUsedFor}
                onChange={(e) => setEditing({ ...editing, bestUsedFor: e.target.value })}
                placeholder="Best used for"
                className="px-3 py-2 rounded-lg bg-inset border border-border-line text-ink"
              />
            </div>

            <input
              type="text"
              value={editing.image}
              onChange={(e) => setEditing({ ...editing, image: e.target.value })}
              placeholder="Image URL (optional)"
              className="w-full px-3 py-2 rounded-lg bg-inset border border-border-line text-sm text-ink"
            />

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={editing.hidden}
                onChange={(e) => setEditing({ ...editing, hidden: e.target.checked })}
                className="accent-[#7C3424]"
              />
              <span>Hide from public site</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-border-line text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm cursor-pointer"
              >
                Save Item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
