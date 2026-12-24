'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { notifyAuthChange } from '@/lib/auth-hint';

function safeNext(raw?: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/trades';
  return raw;
}

export function AuthForm({
  mode,
  nextPath,
}: {
  mode: 'sign-in' | 'sign-up';
  nextPath?: string;
}) {
  const router = useRouter();
  const redirectTo = safeNext(nextPath);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'sign-up') {
        const res = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || 'Could not create account.');
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || 'Invalid email or password.');
          return;
        }
      }
      notifyAuthChange(true);
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError('Authentication failed. Make sure the database is connected.');
    } finally {
      setLoading(false);
    }
  }

  const isSignUp = mode === 'sign-up';
  const switchHref = `${isSignUp ? '/sign-in' : '/sign-up'}${
    nextPath ? `?next=${encodeURIComponent(redirectTo)}` : ''
  }`;

  return (
    <div className="max-w-md mx-auto mt-6 sm:mt-10 panel rounded-2xl p-6 sm:p-7 space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#A1991C]/20 border border-[#A1991C]/55 flex items-center justify-center shrink-0">
          {isSignUp ? (
            <UserPlus className="w-5 h-5 text-gold-text" />
          ) : (
            <LogIn className="w-5 h-5 text-gold-text" />
          )}
        </div>
        <div>
          <h1 className="font-display font-bold text-2xl text-ink">
            {isSignUp ? 'Create Account' : 'Sign In'}
          </h1>
          <p className="text-xs text-muted">
            {isSignUp
              ? 'Sign up to post trade listings on Blox Fruit Trade.'
              : 'Log in to post and manage your trade listings.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#7C3424] bg-[#7C3424]/18 px-3.5 py-2.5 text-xs text-ink">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-3.5">
        {isSignUp && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted">Display Name / Roblox User</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. KitsuneTrader"
              className="w-full px-3.5 py-2.5 rounded-xl bg-inset border border-border-line text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-[#A1991C]"
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-inset border border-border-line text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-[#A1991C]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full px-3.5 py-2.5 rounded-xl bg-inset border border-border-line text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-[#A1991C]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-[#A1991C] text-[#14141C] font-semibold text-sm hover:bg-[#b8af24] transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading
            ? isSignUp
              ? 'Creating account...'
              : 'Signing in...'
            : isSignUp
              ? 'Sign Up'
              : 'Sign In'}
        </button>
        {isSignUp && (
          <p className="text-[11px] text-muted text-center">
            By creating an account, you agree to our{' '}
            <Link href="/terms" prefetch={false} className="text-gold-text hover:underline font-medium">
              Terms &amp; Conditions
            </Link>
            .
          </p>
        )}
      </form>

      <div className="text-xs text-muted text-center pt-1 border-t border-[var(--border-soft)]">
        {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
        <Link href={switchHref} prefetch={false} className="font-semibold text-gold-text hover:underline">
          {isSignUp ? 'Sign In' : 'Sign Up'}
        </Link>
      </div>
    </div>
  );
}
