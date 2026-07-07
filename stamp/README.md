# Glyph Stamp

**The stamp card they can't lose.** The café next to the university already runs paper stamp cards — students lose them, forget them, leave them in the other jacket. Glyph Stamp is that card on the phone they already carry: scan the QR on the counter, sign in once with an email, and the card lives in the browser. No app to install, no password, no hardware for the café beyond the phone the staff already has. Full card, reward voucher, redeemed at the till — the whole loop in five minutes of merchant setup.

This is the Glyph pivot, and it keeps the Glyph DNA: digital physicality. The card is not a progress bar — it's a riso-printed object with one dark ink and one loud stamp ink that overprints the field like a real second pass. A stamp is ink pressed into the card with weight, wobble, and a bleed that never washes out — the minting moment the whole product is built around. When the ninth stamp lands, a receipt prints from under the card carrying the only iridescent thing in the entire app: the foil seal. Shine is structurally the reward.

## Quickstart

```bash
docker compose up -d    # local Postgres on :5544
npm i
cp .env.example .env    # fill AUTH_SECRET + STAMP_TOKEN_SECRET (openssl rand -base64 32)
npm run db:migrate
npm run db:seed
npm run dev
```

Magic links need no email account in dev: leave `RESEND_API_KEY` empty and every sign-in link prints to the server console.

The seed (`prisma/seed.ts`) creates Café Fermata (`/join/fermata`) with demo logins:

| email | who | state |
|---|---|---|
| `owner@fermata.test` | merchant owner | dashboard, settings, scan |
| `staff@fermata.test` | staff | scan page |
| `resi@student.test` | customer | 8/9 — one away, plus an unredeemed voucher |
| `noah@student.test` | customer | 4/9, two full cards behind him |
| `lena@student.test` | customer | fresh 0/9 card |

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full system design (stack, schema, API surface, scale path).

The crux is the stamping protocol: the merchant scans the customer, never the reverse. The customer's open card requests a 60-second HMAC-signed token (`glyph1.<payload>.<signature>`), rendered as a QR that refreshes itself; a signed-in, membership-checked staff phone scans it and posts it to `POST /api/stamps`. The server verifies signature, expiry, membership, and program state, then in a single transaction inserts the stamp — where a unique constraint on the token nonce kills replays forever, not just for 60 seconds — enforces the daily cap, and increments the card; a full card resets to zero, bumps the completed count, and issues a voucher. A screenshotted code dies in a minute, a replayed one dies on the constraint, and the signing secret never leaves the server.

## Deploy (Vercel + Neon)

Point Vercel at this directory as the project root. Environment variables (see `.env.example`):

| variable | purpose |
|---|---|
| `DATABASE_URL` | Neon **pooled** connection string |
| `DIRECT_URL` | Neon **direct** URL, used only by migrations |
| `AUTH_SECRET` | Auth.js secret — `openssl rand -base64 32` |
| `AUTH_URL` | canonical base URL of the deployment (magic links + QR join URLs) |
| `STAMP_TOKEN_SECRET` | HMAC key for stamp tokens — separate from `AUTH_SECRET` on purpose |
| `RESEND_API_KEY` | Resend key for magic-link email; empty in dev logs links to the console |
| `EMAIL_FROM` | From header for magic-link email |

Run migrations in the build step — set the Vercel build command to:

```bash
npx prisma migrate deploy && npm run build
```

(`npm run build` already runs `prisma generate` before `next build`.)

## Scripts

| script | what it does |
|---|---|
| `npm run dev` | dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run start` | serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:floor` | engineering-floor gate (contrast, foil, determinism, motion, network) |
| `npm run db:migrate` | create/apply migrations in dev |
| `npm run db:deploy` | apply migrations (production) |
| `npm run db:push` | push schema without a migration |
| `npm run db:seed` | seed demo data |
| `npm run db:generate` | regenerate the Prisma client |
| `npm run db:studio` | Prisma Studio |

## Design

The design register is called **OVERPRINT**: a quiet, matte, near-black vessel — the app chrome, which never competes — holding one bright printed object per screen. Each café's card is a flat spot-color slab with a curated two-ink duo (merchants pick a preset, never a hex); stamps are hand-pressed rubber marks that multiply over the field like true riso overprint, with deterministic wobble so the card is a stable object, not a slot machine. Personality concentrates at the object's moments — the press, the one-away tension line, the receipt — and iridescence exists in exactly one component: the foil seal on the completion receipt.

The engineering floor, enforced by `npm run check:floor`:

- **Zero runtime network.** Fonts are self-hosted woff2 (`public/fonts/`), QR encode/decode is bundled from npm, no CDNs, no remote assets, no `@import url(`.
- **WCAG AA on every ground.** Every card ink duo must measure ink:field ≥ 4.5 and multiplied-stamp:field ≥ 3.0 before it ships.
- **`prefers-reduced-motion` parity.** Every animation has a static equivalent carrying identical information; keyboard operable with `:focus-visible` rings throughout.
- **A wallet of 20+ cards stays smooth.** Heavy ink effects (grain, filters, blends) mount only on the single focused card; wallet tiles are cheap by architecture.
- **Deterministic rendering.** No `Math.random` in the card path — jitter and ink density are hashed from stable ids, so server render, hydration, and every refresh show the same object.
