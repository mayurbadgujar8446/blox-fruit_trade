export const COOKIE_CONSENT_KEY = 'bft_cookie_consent';
export const OPEN_COOKIE_BANNER_EVENT = 'bft-open-cookie-banner';
export const COOKIE_CONSENT_CHANGE_EVENT = 'bft-cookie-consent-change';

export type CookieConsentChoice = 'accepted' | 'rejected';

export interface CookieConsentState {
  choice: CookieConsentChoice;
  updatedAt: number;
}

export function getCookieConsent(): CookieConsentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (parsed.choice === 'accepted' || parsed.choice === 'rejected') {
      return {
        choice: parsed.choice,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setCookieConsent(choice: CookieConsentChoice): CookieConsentState {
  const next: CookieConsentState = { choice, updatedAt: Date.now() };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(next));
    } catch {
    }
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_CHANGE_EVENT, { detail: next }));
  }
  return next;
}

export function hasOptionalCookieConsent(): boolean {
  return getCookieConsent()?.choice === 'accepted';
}

export function openCookieBanner(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OPEN_COOKIE_BANNER_EVENT));
}
