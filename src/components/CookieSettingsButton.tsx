'use client';

import { openCookieBanner } from '@/lib/cookie-consent';

export function CookieSettingsButton({
  label = 'Manage Cookie Preferences',
  className = 'hover:text-gold-text transition-colors cursor-pointer',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button type="button" onClick={openCookieBanner} className={className}>
      {label}
    </button>
  );
}
