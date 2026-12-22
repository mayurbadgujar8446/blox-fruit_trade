# Blox Fruit Trade

Fast Next.js (App Router, TypeScript) web app for Blox Fruits item values, WFL trade calculations, live Normal & Mirage stock, community trade listings, and an admin control panel.

## Pages

- **`/` — Value List**: All **93 items** (43 Fruits, 41 Skins/Limiteds, 9 Gamepasses) with search, category tabs, rarity & trend filters, Physical/Permanent toggle, sorting, `O/C` owner-choice support, and item detail modals.
- **`/calculator` — WFL Trade Calculator**: Side-by-side offer builder (up to 8 slots per side), Physical/Perm toggles, quantity steppers, live balance bar, and custom WFL margins:
  - `±5%` → **okey-okey**
  - `5%–10%` → **Small W / Small L**
  - `10%+` → **Big W / Super L**
- **`/stock` — Live Dealer Stock**: Normal (4h) & Mirage (2h) stock with ticking countdowns, rare/ultra-rare alerts, and 30s auto-refresh.
- **`/trades` — Trade Listings**: Post offers (or send straight from Calculator), search/filter open & closed deals, and vote W / F / L.
- **`/admin` — Admin Panel**: Password-protected console to edit/hide/add items, revert upstream overrides, close/delete trade listings, set manual stock overrides, toggle the proxy, and display an announcement banner.

## Theme

Single **Mid-Light** theme built from the brand palette:
- Neutrals: `#F0F0F0`, `#9CA49C`, `#4B4B4B`, `#14141C`, `#181414` (soft stone canvas `#DFE2DC`)
- Accents: `#A1991C`, `#83882F`, `#90A463`, `#C49884`, `#7C3424`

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
| `UPSTREAM_BASE_URL` | `https://bloxfruitsvalues.com` | Live proxy source |
| `VALUES_CACHE_TTL_MS` | `600000` | In-memory cache TTL for values (10 min) |
| `STOCK_CACHE_TTL_MS` | `20000` | In-memory cache TTL for stock (20s) |
| `DATA_DIR` | `./data` | Directory where `store.json` persists listings, overrides, and settings |

## Data & Images

- Live server routes parse `bloxfruitsvalues.com`'s `/values/fruits`, `/values/gamepasses`, `/values/skins`, and `/stock` pages and merge updates over `src/lib/catalog.json` (93 items).
- Because `bloxfruitsvalues.com/media/` enforces `Cross-Origin-Resource-Policy: same-origin`, the app includes:
  - Local model images under `public/images/items/*.webp` (fast, zero hotlink errors)
  - A same-origin image proxy route at `/api/image?url=...` for any newly added upstream URLs
