export const AUTH_HINT_COOKIE = 'bft_auth_hint';
export const AUTH_CHANGE_EVENT = 'bft-auth-change';
export const SESSION_CACHE_KEY = 'bft_session_cache';
export const SESSION_CACHE_TTL_MS = 5 * 60 * 1000;

export type AuthHint = 'user' | 'admin' | null;

export function getAuthHint(): AuthHint {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie.split(';');
  for (const raw of parts) {
    const [k, ...rest] = raw.trim().split('=');
    if (k === AUTH_HINT_COOKIE) {
      const val = rest.join('=');
      if (val === 'admin') return 'admin';
      if (val === 'user') return 'user';
      return null;
    }
  }
  return null;
}

export function setAuthHint(value: AuthHint): void {
  if (typeof document === 'undefined') return;
  if (!value) {
    document.cookie = `${AUTH_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    try {
      sessionStorage.removeItem(SESSION_CACHE_KEY);
    } catch {
    }
  } else {
    document.cookie = `${AUTH_HINT_COOKIE}=${value}; Path=/; Max-Age=2592000; SameSite=Lax`;
  }
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function notifyAuthChange(clearCache = false): void {
  if (typeof window === 'undefined') return;
  if (clearCache) {
    try {
      sessionStorage.removeItem(SESSION_CACHE_KEY);
    } catch {
    }
  }
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}
