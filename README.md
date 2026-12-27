# Blox Fruit Trade

Fast Next.js (App Router, TypeScript) web app for Blox Fruits item values, WFL trade calculations, live Normal & Mirage stock, community trade listings, and an admin control panel.

## live Link 
blox-fruittrade.vercel.app
## Pages

- **`/` — Value List**: Search, category tabs (Fruits, Gamepasses, Limiteds), rarity & trend filters, Physical/Permanent toggle, sorting, and item detail modals.
- **`/calculator` — WFL Trade Calculator**: Side-by-side offer builder (up to 8 slots per side), Physical/Perm toggles, quantity steppers, live balance bar, and custom WFL margins:
  - `±5%` → **okey-okey**
  - `5%–10%` → **Small W / Small L**
  - `10%+` → **Big W / Super L**
- **`/stock` — Live Dealer Stock**: Normal (4h) & Mirage (2h) stock with ticking countdowns, rare/ultra-rare alerts, and 30s auto-refresh.
- **`/trades` — Trade Listings**: Browse offers and vote W / F / L publicly. **Sign in required** to post new listings and to close/delete your own listings.
- **`/sign-in` & `/sign-up` — Trader Accounts**: Powered by **Better Auth + PostgreSQL** (Neon Postgres on Vercel Marketplace or local Postgres).
- **`/admin` — Admin Panel**: Password-protected console to edit/hide/add items, revert upstream overrides, close/delete trade listings, set manual stock overrides, toggle the proxy, and display an announcement banner.

## Brand Palette

- Accents: `#A1991C`, `#83882F`, `#90A463`, `#C49884`, `#7C3424`
- Neutrals: `#F0F0F0`, `#9CA49C`, `#4B4B4B`, `#14141C`, `#181414`

## Getting Started

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `ADMIN_PASSWORD` | `admin123` | Password for `/admin` (change before deploying!) |
| `DATABASE_URL` | *(empty)* | PostgreSQL URL (Neon on Vercel Marketplace or local Postgres). Falls back to `data/store.json` when unset. |
| `BETTER_AUTH_SECRET` | *(derived fallback)* | Random secret for Better Auth session signing (set in Production & Preview!) |
| `BETTER_AUTH_URL` | *(request host)* | Canonical origin in Production (e.g. `https://blox-fruittrade.vercel.app`). Leave unset on Preview. |
| `UPSTREAM_BASE_URL` | `https://bloxfruitsvalues.com` | Keyless public proxy source (modeled on `HatedOperator/BloxValues`) |
| `VALUES_CACHE_TTL_MS` | `600000` | In-memory cache TTL for values (10 min) |
| `STOCK_CACHE_TTL_MS` | `20000` | In-memory cache TTL for stock (20s) |
| `DATA_DIR` | `./data` | Directory where `store.json` persists fallback data when `DATABASE_URL` is unset |

Schema reference: [`sql/schema.sql`](./sql/schema.sql) (tables are also created automatically on first request by `src/lib/db.ts`).

## Data Mode & Fallback Behavior

No API keys are required. Server routes proxy:
- `GET {UPSTREAM_BASE_URL}/api/v1/values`
- `GET {UPSTREAM_BASE_URL}/stock` (extracts Next.js RSC `initialSnapshot`)

If upstream is slow or challenged by Cloudflare on a datacenter IP, the app gracefully serves the last cached response or a built-in fallback snapshot and clearly shows a status badge (`Live Proxy`, `Cached`, `Admin Override`, or `Fallback Snapshot`).
