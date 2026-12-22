'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Clock,
  ListChecks,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';

const NAV = [
  { href: '/', label: 'Value List', icon: BarChart3 },
  { href: '/calculator', label: 'Calculator', icon: ArrowLeftRight },
  { href: '/stock', label: 'Live Stock', icon: Clock },
  { href: '/trades', label: 'Trade Board', icon: ListChecks },
  { href: '/admin', label: 'Admin', icon: ShieldCheck },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-border-line backdrop-blur-md"
      style={{ backgroundColor: 'var(--bg-header)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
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

        <nav className="hidden md:flex items-center gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-all border ${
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
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation"
          className="md:hidden p-2 rounded-lg border border-border-line bg-surface text-ink"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-border-line bg-surface px-4 py-3 space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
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
        </div>
      )}
    </header>
  );
}
