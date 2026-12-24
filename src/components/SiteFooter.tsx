import Link from 'next/link';
import { CookieSettingsButton } from '@/components/CookieSettingsButton';

export function SiteFooter() {
  return (
    <footer
      className="border-t border-border-line mt-12 transition-colors"
      style={{ backgroundColor: 'var(--bg-footer)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted">
        <div>
          <span className="font-display font-semibold text-ink">Blox Fruit Trade</span>
          <span className="mx-2 opacity-50">•</span>
          Community trade estimates. Not affiliated with Roblox or Gamer Robot.
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/" prefetch={false} className="hover:text-gold-text transition-colors">
            Values
          </Link>
          <Link href="/calculator" prefetch={false} className="hover:text-gold-text transition-colors">
            Calculator
          </Link>
          <Link href="/stock" prefetch={false} className="hover:text-gold-text transition-colors">
            Stock
          </Link>
          <Link href="/trades" prefetch={false} className="hover:text-gold-text transition-colors">
            Listings
          </Link>
          <Link href="/terms" prefetch={false} className="hover:text-gold-text transition-colors">
            Terms
          </Link>
          <CookieSettingsButton label="Cookies" />
        </div>
      </div>
    </footer>
  );
}
