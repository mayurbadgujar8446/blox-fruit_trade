'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Clock,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import {
  AUTH_CHANGE_EVENT,
  SESSION_CACHE_KEY,
  SESSION_CACHE_TTL_MS,
  getAuthHint,
  setAuthHint,
} from '@/lib/auth-hint';

interface HeaderUser {
  id: string;
  name: string;
  email: string;
}

interface CachedSession {
  user: HeaderUser | null;
  isAdmin: boolean;
  at: number;
}

function readCachedSession(): CachedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSession;
    if (Date.now() - parsed.at > SESSION_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedSession(user: HeaderUser | null, isAdmin: boolean): void {
  try {
    const payload: CachedSession = { user, isAdmin, at: Date.now() };
    sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(payload));
  } catch {
  }
}

const NAV = [
  { href: '/', label: 'Value List', icon: BarChart3 },
  { href: '/calculator', label: 'Calculator', icon: ArrowLeftRight },
  { href: '/stock', label: 'Live Stock', icon: Clock },
  { href: '/trades', label: 'Trade Board', icon: ListChecks },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<HeaderUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function syncSession() {
      const hint = getAuthHint();
      if (!hint) {
        if (!cancelled) {
          setUser(null);
          setIsAdmin(false);
          setIsPending(false);
        }
        return;
      }

      const cached = readCachedSession();
      if (cached && cached.user && (hint !== 'admin' || cached.isAdmin)) {
        if (!cancelled) {
          setUser(cached.user);
          setIsAdmin(cached.isAdmin);
          setIsPending(false);
        }
        return;
      }

      setIsPending(true);
      try {
        const res = await fetch('/api/auth/get-session');
        const json = res.ok ? ((await res.json()) as { user?: HeaderUser | null }) : null;
        const nextUser = json?.user ?? null;
        if (!nextUser) {
          setAuthHint(null);
          if (!cancelled) {
            setUser(null);
            setIsAdmin(false);
          }
          return;
        }
        let nextAdmin = false;
        if (hint === 'admin') {
          const adminRes = await fetch('/api/admin/login');
          if (adminRes.ok) {
            const adminJson = (await adminRes.json()) as { authenticated?: boolean };
            nextAdmin = Boolean(adminJson.authenticated);
          }
        }
        writeCachedSession(nextUser, nextAdmin);
        if (!cancelled) {
          setUser(nextUser);
          setIsAdmin(nextAdmin);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setIsAdmin(false);
        }
      } finally {
        if (!cancelled) setIsPending(false);
      }
    }

    void syncSession();
    const onAuthChange = () => void syncSession();
    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    };
  }, []);

  async function handleSignOut() {
    await authClient.signOut();
    setAuthHint(null);
    setUser(null);
    setIsAdmin(false);
    setOpen(false);
    router.refresh();
  }

  return (
    <header
      className="sticky top-0 z-40 border-b border-border-line backdrop-blur-md"
      style={{ backgroundColor: 'var(--bg-header)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link href="/" prefetch={false} className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#A1991C] via-[#83882F] to-[#7C3424] p-[1px] shadow-md">
            <div className="w-full h-full rounded-[11px] bg-surface flex items-center justify-center">
              <span className="font-display font-bold text-sm text-gold-text group-hover:text-ink transition-colors">
                BT
              </span>
            </div>
          </div>
          <div className="leading-tight">
            <div className="font-display font-bold text-base sm:text-lg tracking-tight text-ink">
              Blox Fruit <span className="text-gold-text">Trade</span>
            </div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-muted">
              Values • WFL • Stock
            </div>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all border ${
                  active
                    ? 'bg-gold/20 text-ink border-gold/70 shadow-[inset_0_1px_0_rgba(240,240,240,0.2)]'
                    : 'text-muted border-transparent hover:text-ink hover:bg-surface hover:border-border-line'
                }`}
              >
                <Icon
                  className="w-4 h-4"
                  style={active ? { color: 'var(--accent-gold-text)' } : undefined}
                />
                {label}
              </Link>
            );
          })}
          {isAdmin && (
            <Link
              href="/admin"
              prefetch={false}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all border ${
                pathname.startsWith('/admin')
                  ? 'bg-gold/20 text-ink border-gold/70 shadow-[inset_0_1px_0_rgba(240,240,240,0.2)]'
                  : 'text-muted border-transparent hover:text-ink hover:bg-surface hover:border-border-line'
              }`}
            >
              <ShieldCheck
                className="w-4 h-4"
                style={pathname.startsWith('/admin') ? { color: 'var(--accent-gold-text)' } : undefined}
              />
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {!isPending && user ? (
            <div className="hidden sm:flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-line bg-inset text-xs font-semibold text-ink max-w-[150px]">
                {isAdmin ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-gold-text shrink-0" />
                ) : (
                  <User className="w-3.5 h-3.5 text-gold-text shrink-0" />
                )}
                <span className="truncate">{user.name}</span>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-line bg-surface text-xs font-medium text-muted hover:text-ink hover:border-[#7C3424] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                href="/sign-in"
                prefetch={false}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-line bg-surface text-xs font-semibold text-ink hover:border-[#A1991C] transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </Link>
              <Link
                href="/sign-up"
                prefetch={false}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#A1991C] text-[#14141C] text-xs font-semibold hover:bg-[#b8af24] transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation"
            className="lg:hidden p-2 rounded-lg border border-border-line bg-surface text-ink"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-border-line bg-surface px-4 py-3 space-y-1.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border ${
                  active
                    ? 'bg-gold/20 text-ink border-gold/65'
                    : 'text-muted border-transparent hover:text-ink hover:bg-inset'
                }`}
              >
                <Icon
                  className="w-4 h-4"
                  style={active ? { color: 'var(--accent-gold-text)' } : undefined}
                />
                {label}
              </Link>
            );
          })}
          {isAdmin && (
            <Link
              href="/admin"
              prefetch={false}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border ${
                pathname.startsWith('/admin')
                  ? 'bg-gold/20 text-ink border-gold/65'
                  : 'text-muted border-transparent hover:text-ink hover:bg-inset'
              }`}
            >
              <ShieldCheck
                className="w-4 h-4"
                style={pathname.startsWith('/admin') ? { color: 'var(--accent-gold-text)' } : undefined}
              />
              Admin
            </Link>
          )}

          <div className="pt-2 mt-2 border-t border-[var(--border-soft)] flex flex-col gap-2">
            {user ? (
              <>
                <div className="px-3 py-1.5 text-xs font-semibold text-ink flex items-center gap-2">
                  {isAdmin ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-gold-text" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-gold-text" />
                  )}
                  {user.name}
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-border-line bg-inset text-sm font-medium text-ink"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/sign-in"
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border-line bg-inset text-sm font-semibold text-ink"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#A1991C] text-[#14141C] text-sm font-semibold"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
