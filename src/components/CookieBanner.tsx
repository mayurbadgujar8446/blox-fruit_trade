'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Cookie, X } from 'lucide-react';
import {
  OPEN_COOKIE_BANNER_EVENT,
  getCookieConsent,
  setCookieConsent,
  type CookieConsentChoice,
} from '@/lib/cookie-consent';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    const existing = getCookieConsent();
    if (existing) {
      setCurrent(existing.choice);
    } else {
      setVisible(true);
    }

    const onOpen = () => {
      const latest = getCookieConsent();
      setCurrent(latest?.choice ?? null);
      setVisible(true);
    };

    window.addEventListener(OPEN_COOKIE_BANNER_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_COOKIE_BANNER_EVENT, onOpen);
  }, []);

  function choose(choice: CookieConsentChoice) {
    setCookieConsent(choice);
    setCurrent(choice);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 right-4 z-50 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-3xl panel rounded-2xl border border-[#A1991C]/55 shadow-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#A1991C]/18 border border-[#A1991C]/50 flex items-center justify-center shrink-0 mt-0.5">
            <Cookie className="w-4 h-4 text-gold-text" />
          </div>
          <div className="space-y-1 text-xs sm:text-sm">
            <div className="font-display font-bold text-ink flex items-center gap-2">
              <span>Cookie Preferences</span>
              {current && (
                <span className="text-[10px] font-sans font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-inset border border-border-line text-muted">
                  Current: {current === 'accepted' ? 'Accepted' : 'Essential Only'}
                </span>
              )}
            </div>
            <p className="text-xs text-muted leading-relaxed">
              We use essential cookies for sign-in sessions and one-time W/F/L voting (no ad
              trackers). Choose whether to allow optional cookies/preferences. Read our{' '}
              <Link
                href="/terms#cookies"
                prefetch={false}
                onClick={() => setVisible(false)}
                className="font-semibold text-gold-text hover:underline"
              >
                Terms &amp; Conditions
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => choose('rejected')}
            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-border-line bg-inset text-xs font-semibold text-ink hover:border-[#7C3424] transition-colors cursor-pointer"
          >
            Reject All
          </button>
          <button
            type="button"
            onClick={() => choose('accepted')}
            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-[#A1991C] text-[#14141C] text-xs font-semibold hover:bg-[#b8af24] transition-colors cursor-pointer"
          >
            Accept All
          </button>
          {current && (
            <button
              type="button"
              onClick={() => setVisible(false)}
              aria-label="Close cookie preferences"
              className="p-1.5 rounded-lg border border-border-line text-muted hover:text-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
