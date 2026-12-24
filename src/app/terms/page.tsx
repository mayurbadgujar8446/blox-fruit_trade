import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Cookie, FileText, ShieldAlert } from 'lucide-react';
import { CookieSettingsButton } from '@/components/CookieSettingsButton';

export const metadata: Metadata = {
  title: 'Terms & Conditions — Blox Fruit Trade',
  description:
    'Terms of use, trading disclaimers, community rules, and cookie policy for Blox Fruit Trade.',
};

const UPDATED_DATE = 'December 24, 2026';

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="panel rounded-2xl p-5 sm:p-7 space-y-3">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-gold-text transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Value List
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#A1991C]/20 border border-[#A1991C]/55 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-gold-text" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-ink">
              Terms &amp; <span className="text-gold-text">Conditions</span>
            </h1>
            <p className="text-xs text-muted">Last updated: {UPDATED_DATE}</p>
          </div>
        </div>
        <p className="text-sm text-muted leading-relaxed">
          By accessing or using <span className="font-semibold text-ink">Blox Fruit Trade</span>,
          you agree to these Terms &amp; Conditions. If you do not agree, please stop using the
          site.
        </p>
      </section>

      <div className="panel rounded-2xl p-5 sm:p-7 space-y-6 text-sm leading-relaxed text-ink/90">
        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink">1. Non-Affiliation Disclaimer</h2>
          <p className="text-muted">
            Blox Fruit Trade is an independent, fan-made community tool. It is{' '}
            <span className="font-semibold text-ink">not affiliated with, endorsed by, or sponsored by</span>{' '}
            Roblox Corporation, Gamer Robot Inc., or the creators of Blox Fruits. All game names,
            fruit titles, and related imagery belong to their respective owners.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink">
            2. Trade Values, WFL Calculator &amp; Stock Data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-muted">
            <li>
              Values, demand ratings, trends, and live dealer stock figures are provided for{' '}
              <span className="font-semibold text-ink">informational and reference purposes only</span>.
            </li>
            <li>
              W/F/L verdicts use fixed percentage margins:{' '}
              <span className="text-ink font-medium">±5% = okey-okey</span>,{' '}
              <span className="text-ink font-medium">5–10% = Small W / Small L</span>, and{' '}
              <span className="text-ink font-medium">10%+ = Big W / Super L</span>.
            </li>
            <li>
              Data may be cached, delayed, or temporarily unavailable. Always verify trades directly
              inside the game before confirming.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink">3. User Accounts &amp; Security</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-muted">
            <li>
              Viewing values, using the calculator, checking live stock, browsing trade listings,
              and casting W/F/L votes do not require an account.
            </li>
            <li>
              An account is required to <span className="font-semibold text-ink">post or manage</span>{' '}
              trade listings. You are responsible for keeping your login credentials secure and for
              all activity under your account.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-sand-text" />
            4. Trade Listings &amp; Community Rules
          </h2>
          <p className="text-muted">When posting trade listings or contact details, you agree not to:</p>
          <ul className="list-disc pl-5 space-y-1.5 text-muted">
            <li>Post scams, phishing links, fake giveaways, or misleading trade offers.</li>
            <li>Advertise real-money trading (RMT), account selling, or cross-game scams.</li>
            <li>Submit spam, abusive language, harassment, or someone else&apos;s private info.</li>
            <li>Attempt to bypass voting limits, rate limits, authentication, or admin protections.</li>
          </ul>
          <p className="text-muted">
            We reserve the right to close or remove any listing that violates these rules or
            appears harmful to the community.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink">5. W/F/L Voting Integrity</h2>
          <p className="text-muted">
            Each visitor or signed-in account may cast only <span className="font-semibold text-ink">one vote</span>{' '}
            (W, F, or L) per trade listing. Automated or repeated vote manipulation is not allowed.
          </p>
        </section>

        <section id="cookies" className="space-y-3 scroll-mt-24 pt-2 border-t border-[var(--border-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg text-ink flex items-center gap-2">
              <Cookie className="w-4 h-4 text-gold-text" />
              6. Cookies &amp; Local Storage
            </h2>
            <CookieSettingsButton
              label="Change Cookie Choice"
              className="px-3 py-1.5 rounded-lg border border-border-line bg-inset text-xs font-semibold text-ink hover:border-[#A1991C] transition-colors cursor-pointer"
            />
          </div>
          <p className="text-muted">
            We do not run third-party advertising or cross-site tracking cookies. Here is what the
            site currently stores in your browser:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-border-line rounded-xl overflow-hidden">
              <thead className="bg-inset text-muted uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-3 border-b border-border-line">Name</th>
                  <th className="py-2.5 px-3 border-b border-border-line">Type</th>
                  <th className="py-2.5 px-3 border-b border-border-line">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)] text-muted">
                <tr>
                  <td className="py-2.5 px-3 font-mono text-ink">better-auth session</td>
                  <td className="py-2.5 px-3">Essential (HttpOnly)</td>
                  <td className="py-2.5 px-3">Keeps signed-in users authenticated.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono text-ink">bft_auth_hint</td>
                  <td className="py-2.5 px-3">Essential</td>
                  <td className="py-2.5 px-3">Lets the header skip unnecessary checks for guests.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono text-ink">bft_voter_id</td>
                  <td className="py-2.5 px-3">Essential (HttpOnly)</td>
                  <td className="py-2.5 px-3">
                    Set only when a guest votes W/F/L to enforce one vote per listing.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono text-ink">bft_cookie_consent</td>
                  <td className="py-2.5 px-3">Local Storage</td>
                  <td className="py-2.5 px-3">Remembers your Accept All or Reject All selection.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono text-ink">bft_session_cache</td>
                  <td className="py-2.5 px-3">Session Storage</td>
                  <td className="py-2.5 px-3">
                    Temporarily caches display state for signed-in users to reduce requests.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-muted text-xs">
            If optional analytics or features requiring non-essential cookies are introduced in the
            future, they will only activate if you selected <span className="text-ink font-medium">Accept All</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink">
            7. Availability &amp; Limitation of Liability
          </h2>
          <p className="text-muted">
            Blox Fruit Trade is provided &ldquo;as is&rdquo; without warranties of any kind. We are
            not responsible for in-game losses, disputed trades between players, incorrect third-party
            data, or temporary service interruptions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-bold text-lg text-ink">8. Changes to These Terms</h2>
          <p className="text-muted">
            We may update these Terms &amp; Conditions as new features are added. The date at the
            top of this page shows when the latest version took effect. Continued use of the site
            after changes means you accept the updated terms.
          </p>
        </section>
      </div>
    </div>
  );
}
