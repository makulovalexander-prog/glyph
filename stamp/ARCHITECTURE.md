# Glyph Stamp — System Architecture

*The pivot MVP: a sleek digital stamp card for small local businesses. The café
next to the university already runs paper stamp cards — students lose them or
leave them at home. Glyph Stamp is that card, on the phone they already carry,
built with the digital-physicality DNA of Glyph: the card is a beautiful object,
the stamp is a satisfying act, the reward feels earned.*

---

## 1. Product scope (MVP)

Two audiences, one app:

- **Customers** (students): scan a QR on the counter → sign in once with email →
  a card appears in their wallet. At the till they show their card's QR, staff
  scans it, a stamp lands with a satisfying press. Full card → reward voucher →
  staff redeems it.
- **Merchants** (the café): 5-minute onboarding wizard → a live loyalty program
  with a printable counter QR. A scan page (any phone with a camera, no native
  app) to give stamps and redeem rewards. A dashboard with the numbers that
  matter: stamps today, active regulars, rewards outstanding.

Deliberately **out** of the MVP: native apps, Apple/Google Wallet passes,
multi-program businesses in the UI (schema supports it), points/tiers, NFC
(phase 2 — NTAG 424 DNA tap-to-stamp is the original Glyph presence tech and
slots into the same `POST /api/stamps` endpoint), payments.

## 2. System architecture

```
                    ┌─────────────────────────────────────────────┐
                    │              Vercel (serverless)            │
   Customer phone   │  ┌───────────────────────────────────────┐  │
  ┌──────────────┐  │  │        Next.js 15 (App Router)        │  │
  │ /wallet PWA  │──┼─▶│                                       │  │
  │ shows QR     │  │  │  Server Components ──── reads ──────┐ │  │
  └──────────────┘  │  │  Route Handlers (/api/*) ── writes ─┤ │  │
   Merchant phone   │  │   · Auth.js v5 (magic link, JWT)    │ │  │
  ┌──────────────┐  │  │   · zod validation at every edge    │ │  │
  │ /scan camera │──┼─▶│   · HMAC stamp tokens (60s TTL)     │ │  │
  │ jsQR decoder │  │  │   · rate limit (memory → Upstash)   │ │  │
  └──────────────┘  │  └──────────────────┬──────────────────┘ │  │
                    └─────────────────────┼────────────────────┘  │
                                          │ Prisma (pooled)
                                          ▼
                              ┌──────────────────────┐   ┌───────────────┐
                              │  Postgres (Neon)     │   │ Resend (email)│
                              │  · append-only Stamp │   │ magic links   │
                              │    event log         │   └───────────────┘
                              │  · unique constraints│
                              │    enforce replay/   │
                              │    race safety       │
                              └──────────────────────┘
```

**Stack** (same bones as `platform/` — proven, zero new services):

| Layer | Choice | Why |
|---|---|---|
| App | Next.js 15, App Router, TypeScript strict | One deployable for marketing, wallet, dashboard, API. Server components = fast reads without client waterfalls. |
| DB | Postgres (Neon prod, Docker local) + Prisma 6 | Relational integrity is the product: uniqueness constraints are the anti-fraud layer. Neon scales to millions of rows on the free tier. |
| Auth | Auth.js v5, email magic link, JWT sessions | Passwordless = lowest friction for students; JWT = stateless at scale. One auth system for both audiences; merchant-ness comes from `Membership`, not a user role. |
| Email | Resend HTTP API (raw `fetch`, no SDK) | Dev fallback logs the magic link to the server console — the app runs with zero external accounts. |
| QR | `qrcode` (render, SVG) + `jsqr` (decode, canvas) | Pure npm, bundled — **no CDNs, no runtime network** (Glyph engineering floor). |
| Styling | Tailwind v4 + CSS custom properties + bespoke card CSS | Utilities for chrome; the StampCard itself is hand-built CSS (it's the product). Self-hosted woff2 fonts from the Glyph repo. |
| Hosting | Vercel + Neon (+ Upstash Redis when >1 region) | `git push` deploys; all free-tier to start. |

**Scaling posture** (what makes this "minimal but scalable"):

1. **Stateless app tier.** JWT sessions, no server memory the correctness
   depends on. Horizontal scale is free.
2. **Correctness lives in Postgres constraints, not application memory.**
   Replay protection = `Stamp.tokenNonce UNIQUE`. Double-join =
   `Card @@unique([programId, customerId])`. Two staff scanning the same code
   race safely — the second insert fails inside the transaction.
3. **Append-only event log.** `Stamp` rows are never mutated; `Card.stampCount`
   is a denormalized counter updated in the same transaction. Analytics comes
   free from the log; the counter keeps reads O(1).
4. **Hot paths are indexed.** Every lookup the till depends on
   (`tokenNonce`, `voucher.code`, `card by program+customer`,
   `stamps by business+time`) hits a unique or composite index.
5. **Rate limiting is an interface** (`src/lib/rate-limit.ts`): in-memory
   sliding window now, drop-in Upstash Redis when multi-instance. The *hard*
   guarantees (replay, daily caps) are DB-enforced and never depended on it.
6. **The API is a real JSON API.** Server components read via Prisma directly,
   but every mutation goes through `/api/*` route handlers — a future native
   app reuses them unchanged.

## 3. The stamping protocol (the crux)

Threat model: students *will* try to stamp themselves; codes *will* be
screenshotted and shared.

**Flow — merchant scans customer (not the reverse):**

1. Customer opens their card → app calls `POST /api/cards/:id/stamp-token` →
   server mints `glyph1.<base64url(payload)>.<base64url(hmac-sha256)>` with
   `{cardId, nonce, exp: now+60s}`, rendered as a QR that auto-refreshes.
2. Staff phone (signed-in, membership-checked) scans it on `/scan` and posts
   the token to `POST /api/stamps`.
3. Server verifies, in order: HMAC signature (constant-time compare) → expiry →
   staff membership in the card's business → program active → **transaction**:
   - `INSERT Stamp(tokenNonce)` — unique constraint kills replays forever,
     not just for 60s;
   - daily cap check (`Program.dailyStampLimit`, counted inside the txn);
   - increment `Card.stampCount`; if it reaches `stampsRequired` → reset to 0,
     `completedCount++`, create `Voucher` with human-readable code.
4. Response tells the staff phone `STAMPED (4/9)` or `COMPLETED + voucher` —
   and the customer's card animates the new stamp in.

Why this beats the alternatives: a static counter QR the *customer* scans can be
photographed once and stamped from a dorm room forever; TOTP-rotating counter
displays need hardware. Merchant-scans-customer needs zero hardware beyond the
staff phone and keeps the secret (the HMAC key) server-side only.

**Vouchers** ride the same rails: QR encodes `glyphv.<CODE>`; the same scanner
recognizes the prefix and redeems atomically (`UPDATE ... WHERE status=EARNED`).

## 4. Database schema

```
User            — Auth.js standard (id, email unique, name) + relations
Account/Session/VerificationToken — Auth.js
Business        — id, name, slug UNIQUE, tagline?, theme JSONB
Membership      — userId + businessId + role(OWNER|STAFF), UNIQUE(userId,businessId)
Program         — businessId, name, rewardText, stampsRequired(2–20),
                  dailyStampLimit(default 1), active
Card            — programId + customerId UNIQUE, stampCount, completedCount
Stamp           — cardId, programId, businessId, customerId, stampedById,
                  source(SCAN|MANUAL), tokenNonce UNIQUE, createdAt
                  INDEX(cardId,createdAt), INDEX(businessId,createdAt)
Voucher         — code UNIQUE (8-char, unambiguous alphabet), cardId, programId,
                  businessId, customerId, status(EARNED|REDEEMED|VOID),
                  earnedAt, redeemedAt?, redeemedById?
                  INDEX(businessId,status), INDEX(customerId,status)
```

Denormalized `businessId`/`customerId` on `Stamp`/`Voucher` keep dashboard
queries single-table. `theme` JSONB lets per-café card art evolve without
migrations (the platform's proven pattern).

## 5. API surface

All mutations: JSON route handlers, zod-validated, session-checked, errors as
`{ error: { code, message } }` with correct HTTP status.

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/business` | user | Create business + default program + OWNER membership (onboarding wizard) |
| `PATCH /api/business/:id` | owner | Rename, tagline, theme |
| `POST /api/business/:id/staff` | owner | Add staff by email (upserts user; membership attaches) |
| `DELETE /api/business/:id/staff/:membershipId` | owner | Remove staff |
| `GET /api/business/:id/stats` | member | stampsToday/Week, active cards, uniques, vouchers out/redeemed, 30-day series |
| `PATCH /api/programs/:id` | owner | Edit reward, stampsRequired, dailyStampLimit, active |
| `POST /api/join/:slug` | user | Customer joins → card created (idempotent) |
| `GET /api/wallet` | user | My cards + earned vouchers |
| `POST /api/cards/:id/stamp-token` | card owner | Mint 60s HMAC QR token (rate-limited) |
| `POST /api/stamps` | staff/owner | **Hot path** — verify token, stamp, maybe complete + voucher |
| `POST /api/vouchers/redeem` | staff/owner | Redeem by code, atomic |
| `GET/POST /api/auth/*` | — | Auth.js (magic link) |

## 6. UI architecture

```
src/app/
  layout.tsx, globals.css        ← design tokens, fonts, shared primitives
  page.tsx                       ← landing (merchant-facing pitch)
  login/                         ← magic link (email form → "check your inbox")
  join/[slug]/                   ← counter-QR target: business card preview + join
  (customer)/wallet/             ← card grid (the objects)
  (customer)/wallet/[cardId]/    ← focused card + rotating stamp QR + vouchers
  (merchant)/dashboard/          ← stats
  (merchant)/dashboard/scan/     ← camera scanner (stamps + voucher redeem)
  (merchant)/dashboard/settings/ ← program, staff, counter-QR print sheet
  (merchant)/onboarding/         ← create business wizard
  api/…                          ← route handlers above
src/components/
  StampCard.tsx + stamp-card.css ← THE product: tactile card, pressed-ink stamps,
                                   stamp-landing animation (reduced-motion safe)
  QrCode.tsx                     ← SVG QR (server-renderable)
  Scanner.tsx                    ← getUserMedia + jsQR loop, torch, error states
src/lib/
  db.ts, auth.ts, auth-actions.ts, stamp-token.ts, vouchers.ts,
  rate-limit.ts, validation.ts, api.ts (guards + error helpers)
```

Route groups `(customer)`/`(merchant)` carry auth-guard layouts. Reads happen
in server components (no fetch waterfalls); interactive islands (`Scanner`,
QR refresh, stamp animation) are small client components.

**Design language — digital physicality, café register:** warm paper ground,
espresso ink, a pressed-red stamp mark. Cards render as objects (subtle grain,
real border, weight via shadow), stamps land with a spring-press animation and
are *ink*, not checkmarks. Anton for display counts, Cormorant italic for the
reward line, Inter for UI. WCAG AA everywhere; `prefers-reduced-motion` freezes
all motion; **zero runtime network** — fonts self-hosted woff2.

## 7. Engineering floor (inherited from Glyph)

1. No runtime network: no CDNs, self-hosted fonts, npm-bundled QR libs.
2. Legibility: WCAG AA on every ground.
3. `prefers-reduced-motion` respected; keyboard operable; `:focus-visible`.
4. A wallet of 20+ cards stays smooth — heavy treatment only on the focused card.

## 8. Deploy & scale path

- **Now:** Vercel (this dir as root) + Neon `DATABASE_URL`/`DIRECT_URL` +
  `AUTH_SECRET`, `STAMP_TOKEN_SECRET`, `RESEND_API_KEY`. `prisma migrate deploy`
  in build. Local: `docker compose up -d` + `npm run db:migrate`.
- **10³ users:** nothing changes.
- **10⁵ users:** Upstash behind `rate-limit.ts`; Plausible (cookieless) analytics.
- **10⁶ users:** read replicas for dashboards (stats queries are already
  separable), partition `Stamp` by month if needed, move vouchers/stamps to a
  queue only if till latency demands it (it won't for a long time — the hot
  path is one indexed transaction).
- **Phase 2 (the Glyph DNA):** NTAG 424 DNA tap points — tap the counter, the
  SUN-signed URL hits the same stamp pipeline; per-café card art becomes the
  `theme` JSONB the Tessera engine already knows how to render.
