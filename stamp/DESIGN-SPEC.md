# GLYPH STAMP — Final Design Specification (v1.0, single source of truth)

**Codename: OVERPRINT.** Consensus winner of the three-concept bake-off, with grafts from COUNTERPRESS (ink physics, receipt voucher, re-ink pass, contrast-as-CI) and MINTMARK (Show-code mode, N-gating, accent discipline, brand roundel, perf hygiene). This document supersedes the seed direction in `/Users/alex/dev/glyph/stamp/ARCHITECTURE.md` §6 and is bound by `/Users/alex/dev/glyph/CREATIVE-DIRECTION.md` (two registers) and the engineering floor (no runtime network, WCAG AA, reduced-motion parity, 20+ card wallet stays smooth).

Proof mocks (reference only, do not ship): `/private/tmp/claude-501/-Users-alex-AIOS/3c5285a6-079d-43f1-9402-0057e7057596/scratchpad/overprint-mock.html`, `counterpress-proto.html`, `mintmark-proof.html`. Fonts: `/Users/alex/dev/glyph/stamp/public/fonts/` (Anton-latin, CormorantGaramond-italic-latin, Inter-latin — all woff2, self-hosted). CI gate: `python3 /Users/alex/dev/glyph/tools/check_floor.py` (extend per §11).

---

## 1. Design thesis + voice

**Thesis.** Each café's stamp card is a riso-printed pocket poster — a flat spot-color slab, one dark ink, one loud stamp ink that multiplies over the field like real overprint — floating in Glyph's quiet near-black room. A stamp is ink pressed into an object, with weight, wobble, and a persistent bleed — never a checkmark toggled in an interface. Iridescence exists in exactly one place: the foil seal on the completion receipt — shine is literally, structurally, the reward.

**Voice rules.**
- App chrome copy: plain, modern, sentence case. No meme voice, no loyalty-app cheer ("earn points!", "rewards await!"), no exclamation marks in chrome.
- Personality concentrates at the object's moments: stamp toast, one-away line, completion, voucher. Warm, dry, brief — the chalkboard by the till.
- Anti-urgency is the register's flex: "No rush — it keeps."
- Never use: crypto/NFT/collectible vocabulary ("mint", "drop", "holographic", "rare") in any user-facing string. The founder's word "minting moment" is internal only.
- No Cyrillic/brat grit here — that voice belongs to Tessera venues, not a student punch card.

---

## 2. Token sheet

### 2a. Vessel (the app — inherited verbatim from the north star, do not fork)

```css
:root {
  --bg:          #0a0c10;                 /* near-black ground */
  --bg-grad-1:   #161a2e;                 /* muted indigo wash */
  --bg-grad-2:   #241a30;                 /* muted violet wash */
  --bg-grad-3:   #122428;                 /* muted teal wash */
  --surface:     #14171d;                 /* panels, sheets */
  --surface-2:   #1b1f27;                 /* inputs, hover */
  --border:      rgba(255,255,255,.07);   /* hairline only — no bevels */
  --text:        #eceef2;                 /* 16.85:1 on --bg */
  --muted:       #9aa0ab;                 /* 6.83:1 on --surface */
  --faint:       #868d9a;                 /* 5.38:1 on --surface */
  --accent:      #8b8cf0;                 /* 6.62:1 on --bg */
  --accent-dim:  #4a4b86;
}
```

Ambient background: the three washes as large blurred radial gradients drifting very slowly (frozen under reduced-motion), plus barely-there grain. Matte everything.

### 2b. Card — curated ink duos (field = paper, ink = print, stamp = second pass)

Set per-card via inline custom properties; hexes resolve **server-side** from this table (merchants pick a preset id, never a hex).

| preset id | `--field` | `--ink` | `--stampink` | ink:field | multiplied-stamp:field |
|---|---|---|---|---|---|
| `espresso` (default) | `#F2E9D8` | `#2B1A10` | `#E0402A` | 13.85 | 3.93 |
| `fluoro` (flagship/marketing) | `#FF48B0` | `#38102A` | `#0078BF` | 5.34 | 4.40 |
| `transit` | `#62A8E5` | `#0E1B3D` | `#FF4438` | 6.64 | 4.29 |
| `matcha` | `#A8D8B9` | `#123B24` | `#E0402A` | 7.86 | 4.73 |
| `tangerine` | `#FF8A3D` | `#3A1404` | `#0E1B3D` | 6.99 | 8.23 |
| `paper` | `#F3F0E8` | `#17408B` | `#E0402A` | 8.61 | 4.09 |

**AA rules bought by these measurements (assert in CI, §11):**
1. Every duo: `ink:field ≥ 4.5` (text AA) and `multiplied-stamp:field ≥ 3.0` (non-text AA).
2. Ink-colored **text never sits on a stamp mark** (ink:stamp bottoms out ~1.2:1).
3. **No sub-full-opacity ink on text.** Hierarchy comes from size/spacing/case only. (Two decorative exceptions, both non-text content: slot numerals at ink 35%, the count's "/9" denominator at 55% — it repeats an AA-passing numeral.)

### 2c. Foil (completion seal ONLY)

```css
--foil: conic-gradient(from 210deg,
        #00e5ff, #7a3cff, #ff2d9b, #ff8a00, #b6ff00, #00e5ff);
/* always rendered with: filter: saturate(.85);
   card grain layered OVER it (multiply);
   venue glyph overprinted in rgba(20,10,5,.82);
   scalloped prize-sticker edge via radial scallop mask. */
```

This gradient appears in exactly one component: `<FoilSeal/>` inside the completion receipt. Nowhere else — not the landing page, not buttons, not tiles. Grep-enforced (§11).

### 2d. Semantic states — the three-meanings accent law (lintable)

| color | meaning | allowed surface |
|---|---|---|
| `--accent #8b8cf0` | interaction (focus rings, links, active nav, QR countdown) | **vessel only** — never touches the card |
| `--stampink` (as ring/line) | anticipation (one-away state) | **card only** |
| `--foil` | earning | **completion seal only** |

Never mixed, never leaking. This is the lint-able replacement for "foil discipline is a team norm."

---

## 3. Type scale

All fonts self-hosted from `/Users/alex/dev/glyph/stamp/public/fonts/`. Anton is Latin-only and uppercase-native: every Anton role carries the fallback stack `Anton, "Inter", system-ui, sans-serif` with `font-weight: 700` engaged only when Anton is absent (non-Latin café names degrade to bold Inter, and venue names get `clamp()` sizing from day one).

| role | family | size / line-height | weight | case | color |
|---|---|---|---|---|---|
| Display (landing H1) | Anton | clamp(44px, 8vw, 72px) / 1.0 | 400 | UPPERCASE | `--text` |
| Wordmark "GLYPH" | Anton | 20px / 1 | 400, flat, no treatment | UPPERCASE | `--text` |
| Card venue name | Anton | 34px / 0.96 focused · 17px tile, ls .01em | 400 | UPPERCASE | `--ink` |
| Reward line (card) | Cormorant Garamond | 18px / 1.3 | italic | Sentence | `--ink` (full opacity) |
| Counter (card count) | Anton | 44px numerals focused; "/N" 22px at ink 55% · tile 17px | 400 | — | `--ink` |
| Serial strip | `ui-monospace` system stack | 10.5px / 1, ls .14em | 400 | UPPERCASE | `--ink` (full) |
| Slot numerals (empty slots) | Inter | 11px | 600 | — | `--ink` @ 35% (decorative) |
| Receipt title "ON THE HOUSE" | Anton | 30px / 1 | 400 | UPPERCASE | `--ink` |
| Voucher code | `ui-monospace` | 20px, ls .3em | 400 | UPPERCASE | `--ink` |
| UI label | Inter | 11px, ls .12em | 600 | UPPERCASE | `--faint` |
| UI body | Inter | 15–16px / 1.5 | 400 | Sentence | `--text` / `--muted` |
| UI button | Inter | 14px | 600 | Sentence | per component |

Cormorant italic appears in exactly two lines in the whole product: the card's reward line and the receipt's completion line. It is a grace note, not a system.

**Hierarchy on the card is fixed and never inverts: venue name > reward line > slots > count > serial.** The count is big but reads as data-graphic, never competing with the name.

---

## 4. StampCard anatomy

### 4a. DOM / layer sketch

```html
<article class="stamp-card" data-mode="tile|focus"
         data-state="active|one-away|complete"
         style="--field:#FF48B0; --ink:#38102A; --stampink:#0078BF">
  <span class="sc-grain" aria-hidden="true"></span>
       <!-- shared feTurbulence data-URI tile, opacity .07,
            mix-blend-mode: multiply — FOCUS MODE ONLY -->
  <span class="sc-frame" aria-hidden="true"></span>
       <!-- 1.5px solid var(--ink) inset frame;
            ::before = ghost frame in var(--stampink),
            offset 2px,1.5px, opacity .55, multiply
            (riso mis-registration) — FOCUS MODE ONLY -->
  <header>
    <h3 class="sc-name">CAFÉ KRANZ</h3>
    <p class="sc-reward">10th coffee’s on us</p>
         <!-- one-away state swaps this text, see 4d -->
  </header>
  <div class="sc-grid" role="img" aria-label="6 of 9 stamps">
    <div class="sc-slot">                     <!-- ×N, N = 2–20 -->
      <span class="sc-ring" aria-hidden="true">4</span>
           <!-- 1.5px circle, var(--ink) @ .28; Inter 600 11px
                slot numeral (ink @ 35%) shown only while empty -->
      <!-- filled slots only (focus mode gets all four layers;
           tile mode renders a plain dot instead — see §7): -->
      <span class="sc-bleed" aria-hidden="true"></span>
           <!-- STEAL (Counterpress): blurred duplicate of the mark,
                scale 1.04, opacity .30, multiply — STATIC at rest;
                animates once at landing then never again -->
      <span class="sc-ghost" aria-hidden="true"></span>
           <!-- STEAL (Counterpress): duplicate of the mark at
                translate(0.9px,-0.6px), opacity .28, under the
                main strike — static, riso double-tap -->
      <span class="sc-stamp"><svg>…</svg></span>   <!-- §5 -->
      <span class="sc-reink" aria-hidden="true"></span>
           <!-- dark duplicate at opacity 0; used only by the
                completion re-ink pass (opacity-only animation) -->
    </div>
  </div>
  <footer class="sc-strip">   <!-- 1.5px var(--ink) rule above -->
    <span class="sc-count">6<span class="of">/9</span></span>
    <span class="sc-serial">Nº 0342 · 3RD CARD</span>
  </footer>
</article>

<aside class="sc-receipt" hidden> … </aside>
     <!-- completion voucher, docked under the card's bottom edge — §6c.
          NOT inside the card; the card never flips. -->
```

Card slab: 20px radius, flat `var(--field)` fill, one **static** shadow `box-shadow: 0 24px 48px -18px rgba(0,0,0,.85)` (weight in the dark room; never animated — the press animates `transform` only).

### 4b. Slot grid rules (N = 2–20)

- Columns: **N ≤ 4** → single centered row, 64px slots. **5–9** → 3 columns, 56px slots. **10–12** → 4 columns, 48px. **13–20** → 5 columns, `clamp(38px, 9cqw, 44px)`.
- Gap: `12px 14px`. Grid is `role="img"` with an `aria-label` stating "X of N stamps"; individual slots are `aria-hidden` (the count text carries the information).
- Fill order: left→right, top→bottom. The next empty slot is `.sc-slot.next` (used by one-away and by the landing animation target).

### 4c. Empty vs filled

- **Empty:** the 1.5px ink ring at .28 opacity + slot numeral at ink 35%. Nothing else. It reads as a printed circle waiting for ink.
- **Filled:** ghost → bleed → stamp stack (§5), all `mix-blend-mode: multiply` so overlaps with the ring and frame darken like true overprint. End state of the landing animation is pixel-identical to a statically rendered filled slot (SSR/refresh shows the same card).

### 4d. One-away state (`data-state="one-away"`)

**Gated: fires only when N ≥ 4** (steal from Mintmark — 2–3-stamp programs must not live permanently in tension).
- The last empty ring switches to 2px `var(--stampink)` at .9, its numeral to stampink @ .7.
- The reward line swaps to the tension line: **"One more. Next one's on us."**
- No animation, no glow, no breathing. The state sells itself standing still (it is also the reduced-motion landing hero, §9).

### 4e. Per-café theming (`Business.theme` JSONB)

```json
{ "preset": "fluoro", "glyph": "croissant" }
```

- `preset`: enum of §2b ids. Server resolves to hexes; the client never receives raw merchant hexes. Unknown/absent → `espresso`.
- `glyph`: enum of the curated library (§5) or `"initial"` (default). Unknown → `initial`.
- That is the entire override surface at MVP. Free hex-picking is post-MVP and gated behind the automated AA validator (§11) — a merchant can never break contrast or taste. Any new duo added to the table must pass the two ratio rules in CI before it ships.

---

## 5. The stamp mark

One stamp = a hand-pressed rubber stamp, inline SVG, 72×72 viewBox, `color: var(--stampink)`, `mix-blend-mode: multiply`.

- **Form:** outer circle r29, stroke-width 3.2, + the venue glyph as a **filled silhouette** centered inside, slightly overflowing/off-center from its slot ring — pressed by hand, not placed by a computer.
- **Glyph library v1 (curated in onboarding):** cup, bean, croissant, bagel, pizza slice, ramen bowl, book, bike, flower, sun, star, + **Anton initial-letter A–Z** as the always-works fallback. Drawing rules: one color, filled shapes over strokes, minimum feature 3px at the 72 box, must survive erosion at 50% scale. (The croissant needs a redraw pass before ship — flagged from the mock.)
- **Ink texture — two shared SVG filters, mounted ONCE in a 0×0 `<defs>` svg at app root** (never per-stamp filter instances):
  - `#ink-rough`: `feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2"` → `feDisplacementMap scale="4"` — wobbled edges.
  - `#ink-erode`: `feTurbulence baseFrequency=".28" numOctaves="3"` → `feComponentTransfer` discrete alpha threshold → `feComposite in` — speckled ink starvation. Three seed variants; stamp *i* references seed `i % 3` by id.
  - **Filters are static, always.** No filter ever animates; the mark carries no filter while transforming during the press? — it does carry it, but the filter values never change and the press is transform/opacity only. If profiling on a mid-tier Android shows re-rasterization jank during the press, the sanctioned fallback is pre-baking the three eroded variants to data-URI paths at build time. No other fallback is sanctioned.
- **Deterministic jitter + density (SSR/hydration-safe — `Math.random` is banned in card rendering):**
  - `rotate = ((i*137) % 17) − 8` deg; `translate = (((i*89) % 5) − 2, ((i*53) % 5) − 2)` px.
  - **Ink density (steal, Counterpress):** `--dens` ∈ .86–.97 per slot, seeded from `hash(cardId + slotIndex)` — applied as opacity on the main strike, layered on top of the 3-seed erosion so no two stamps on a card share a wear pattern, yet the card is identical on every render.
- **Ghost strike (steal, Counterpress):** static duplicate of ring+glyph at `translate(0.9px, −0.6px)`, opacity .28, *under* the main strike — the double-tap every hand stamp leaves. One extra static node per stamp; zero filter cost.
- **Bleed (steal, Counterpress):** a pre-blurred duplicate (`filter: blur(.6px)` baked, or a pre-blurred path) at scale 1.04, opacity .30, multiply — static at rest; it animates only during the landing (§6).

**No photographic texture anywhere in this system.** Everything is procedural: turbulence, gradients, masks.

---

## 6. The minting moment

Trigger: `POST /api/stamps` success reaches the customer's open focused card (client polls ~3s while the QR sheet is open). `navigator.vibrate(35)` on impact where available (haptics are exempt from reduced-motion — they are not screen motion).

Easing tokens:

```css
--ease-hover:  ease-out;
--ease-press:  cubic-bezier(.55, 0, .85, .25);
--ease-settle: cubic-bezier(.22, 1.4, .36, 1);
--ease-roll:   cubic-bezier(.2, .7, .2, 1);
--ease-print:  cubic-bezier(.2, .8, .3, 1);
```

### 6a. Stamp landing (~700ms — queue-fast, satisfaction front-loaded)

| # | t (ms) | beat | motion | easing |
|---|---|---|---|---|
| 1 | 0–140 | stage clears | QR sheet slides down 12px, dims to .25 | ease-out |
| 2 | 0–160 | ink hovers | full stamp stack (ghost+mark) appears over `.next` slot: opacity 0→.9, `translateY(−16px) scale(1.5)` | --ease-hover |
| 3 | 160–300 | **THE PRESS** | `scale 1.5→.96, translateY→0` | --ease-press |
| 4 | 300–390 | card takes the hit | whole card `scale(.985) translateY(1px)`, 90ms in / 90ms out; `navigator.vibrate(35)`. Shadow does NOT animate. | ease-out |
| 5 | 300–420 | settle + ink bite | mark `.96→1`, rotation settles onto its deterministic jitter; **bleed layer** scales .9→1.04, opacity 0→.45→**.30 and persists forever** (ink wicking into fibers) | --ease-settle |
| 6 | 380–560 | odometer | old numeral `translateY(−.5em)` out, new numeral in from `+.5em`, 180ms; "/N" never moves | --ease-roll |
| 7 | 560 | the line | vessel toast below card: "Stamped. 3 to go." — 120ms fade in, auto-dismiss 2.2s | — |

Rules: transform + opacity only; **no filter animates, no box-shadow animates**; blend and erosion layers are static throughout. End state is pixel-identical to static render. If the new state is one-away (and N ≥ 4), the ring/reward-line swap happens at 560ms with a 160ms crossfade.

### 6b. Completion crescendo (~2.6s — the one allowed spectacle)

**Resolved decision — the flip is cut.** Two of three judges preferred the receipt over the card flip, and the flip carried two independent risks (hides the earned 9/9 grid at the proudest moment; `mix-blend-mode` inside `preserve-3d` is quirky cross-browser, Safari especially). The voucher is a **receipt that prints out from under the card's bottom edge**, carrying the foil seal. The earned grid stays visible the whole time. Nine matte presses, a hand checks the row, a beat of silence — then the receipt prints and there's foil.

| # | t (ms) | beat |
|---|---|---|
| 1 | 0–420 | ninth press — beats 1–5 of §6a exactly |
| 2 | 420–620 | odometer ticks 9/9; serial strip crossfades to **FULL CARD** (Anton) |
| 3 | 620–980 | **re-ink pass** (steal, Counterpress): each filled slot's `.sc-reink` dark duplicate runs opacity 0→.06→0 over 120ms, staggered 30ms left→right in fill order — a hand checking the row. Opacity-only; zero filter cost |
| 4 | 980–1180 | **dead beat. Nothing moves.** (anticipation — protect this) |
| 5 | 1180–1630 | **the receipt prints:** `.sc-receipt` slides from under the card's bottom edge — `translateY(−24px)→0` + `max-height 0→220px`, 450ms, --ease-print. Same `--field` ground + grain; **scalloped perforation** along its top edge via `mask: radial-gradient(circle 5px at 10px 0, transparent 98%, #000) -10px 0 / 20px 100%`; dashed ink rules boxing the code |
| 6 | 1630–1960 | **the foil seal lands** on the receipt with the press choreography at 1.15× (hover 120ms → press 140ms → settle 90ms, same curves); `vibrate(35)` on impact |
| 7 | 1960–2460 | **one sheen sweep** crosses the seal: `background-position −120%→120%`, 500ms ease-out — the only holo motion the user ever sees. Then the seal RESTS as §2c: saturate(.85), grain over it, dark overprinted venue glyph, scalloped edge — a printed prize sticker, never an RGB wheel |
| 8 | 2460+ | code + "SHOW THIS AT THE COUNTER" fade in 160ms; toast: **"Full card. It's already yours. Your next one's already started."** — and the card above crossfades (300ms) to card Nº n+1: fresh empty rings, count 0/N (schema resets `stampCount→0`). The receipt stays docked until redeemed |

Receipt contents, top to bottom: "ON THE HOUSE" (Anton 30, `--ink`) → completion line (Cormorant italic: the program's reward, e.g. *"One coffee, any size."*) → **FoilSeal** 120px → voucher code (`ui-monospace` 20px, ls .3em, dashed ink rules above/below) → "SHOW THIS AT THE COUNTER" (Inter 600 11.5px, ls .09em) → "No rush — it keeps." (Inter, `--ink`). Redeemed state: diagonal eroded **REDEEMED** overstamp in `var(--ink)` across the seal (uses `#ink-erode`), code struck through.

**Perf hygiene (steal, Mintmark):** `will-change: transform, opacity` applied to animating nodes at sequence start, removed at settle. On viewports ≤ 480px: re-ink stagger widens to 50ms and the sheen drops any blur. Nothing in this sequence animates a filter or blend value.

### 6c. Reduced-motion fallback (per beat, engineering floor)

- **Landing:** beats 1–6 collapse — stamp (with static bleed at .30 and ghost), count, and state swap appear instantly in final form. Toast still displays 2.2s (opacity swap, no slide).
- **Completion:** card shows 9/9 + FULL CARD instantly; no re-ink pass; receipt appears fully extended; seal present with **sheen frozen at 35% position**; toast shows. Layout and information identical to the animated path.
- Ambient vessel gradients hold static. No beat has information that exists only in motion.

### 6d. Where things run

- **Wallet grid tiles:** none of the above. Tiles never animate beyond a 150ms hover/press transform.
- **Focused card:** everything above, one card at a time (route-enforced — `/wallet/[cardId]` is the only place `data-mode="focus"` mounts).

---

## 7. App chrome (vessel register — matte, quiet, hairline)

Global: `--bg` ground with the three ambient washes + faint grain; `--surface` panels with `--border` hairline and soft diffuse shadow; Inter; `--accent` for focus rings, links, active nav only; `:focus-visible` everywhere; no gloss, bevels, scanlines, or HUD anywhere in chrome.

### 7a. Wallet grid (`/wallet`) — cheap by architecture
- Tile = the same `StampCard` component with `data-mode="tile"`: flat `--field` slab, Anton name 17px, Anton count top-right, one row of N dots (filled = solid `--stampink` disc, empty = ink ring @ .3). **Grain, frame ghost, bleed, ghost, stamp SVGs, filters, blends: not mounted** (conditional render, not `display:none`). ≤ 15 DOM nodes per tile; `content-visibility: auto` on the grid; one `transform .15s` on press.
- The wallet's beauty is compositional: distinct bright slabs floating in the near-black room. Caption under each tile in vessel register: name (Inter 13.5/600, `--text`), "6 of 9 · 10th coffee's on us" (11.5, `--faint`).
- Empty state: the pressed-G roundel (§10) + "No cards yet. The QR on the counter is the way in."

### 7b. Focused card (`/wallet/[cardId]`) — the heavy one
- Full card (grain, mis-registration frame, eroded multiply stamps, press animations), optional pointer/touch tilt ±5°, transform-only, frozen under reduced-motion.
- **The QR is vessel, never object:** a `--surface` sheet **below** the card, hairline border — "Show this to be stamped" (Inter), white QR box (QR modules dark-on-white for scan reliability), mono countdown with a thin `--accent` depleting ring (the one place accent appears on this screen). The QR never sits on the tilting element.
- **Show-code mode (steal, Mintmark):** on short viewports (card + sheet don't co-fit, roughly `max-height: 700px`), the focused card compresses to a ~64px header strip (name + count) so the rotating QR is guaranteed above the fold. Till UX beats art. Tapping the strip re-expands.
- Earned vouchers (receipts) dock below the QR sheet, newest first.

### 7c. Login + join
- `/login`: centered `--surface` panel, wordmark flat, one email input (`--surface-2`, hairline, `--accent` focus ring), button "Send the link". Sent state: "Check your inbox. The link works for 15 minutes."
- `/join/[slug]`: the business's card preview (tile-grade rendering — this page must be fast on a queue phone) + "Get your card" (`--accent` fill, dark text) + sub "No app. No password. Just your email."

### 7d. Merchant surfaces — pure vessel, zero spectacle
- `/dashboard`: stat panels (`--surface`, hairline, Inter; numbers may use Anton at ≤ 28px, flat `--text`). No card art beyond a small tile-grade preview.
- `/dashboard/scan`: full-bleed camera, matte chrome, plain Inter result toasts (§9 — staff strings). Result banner colors: success uses `--text` on `--surface` with a hairline, **never green-glow, never stampink, never foil**. Speed at the till beats spectacle; the customer's phone is where the show happens.
- `/dashboard/settings` + `/onboarding`: vessel forms; the theming step shows the six duos as live tile-grade swatches ("Pick your ink") and the glyph library as a grid of stamped previews. Print sheet for the counter QR: black-on-white utility document, wordmark small, "Scan for your stamp card" — deliberately unstyled beyond type.

---

## 8. Landing page (merchant-facing, vessel register)

Vessel-dark throughout; ambient washes; the ONLY object-register elements on the page are the demo cards. No foil anywhere on this page.

1. **Nav:** GLYPH wordmark (Anton 20, flat `--text`) left; "Sign in" (Inter, `--muted`) right.
2. **Hero** (two columns, stacks on mobile card-first):
   - Left — eyebrow (UI label style, `--faint`): "LOYALTY FOR REAL PLACES". H1 (Anton): **"THE STAMP CARD THEY CAN'T LOSE."** Sub (Inter 17, `--muted`): *"Your regulars already carry it — it's their phone. Glyph is your paper stamp card, digitized: no app to install, no hardware to buy, five minutes to set up."* CTAs: primary **"Set up your card"** (`--accent` fill, dark text) + ghost **"See a stamp land"** (scrolls to demo).
   - Right — the fluoro Café Kranz card at a slight angle, a stamp landing on a ~6s loop (the one heavy card on the page). **Reduced-motion: the static one-away card — 8/9 with the hot stampink ring and "One more. Next one's on us."** — the tension state sells the product standing still (steal, Counterpress).
3. **How it works:** three `--surface` panels — "Print the QR — it comes out of the setup wizard." / "They scan once — the card lives in their browser." / "You stamp with your phone — no hardware, ever."
4. **Pick your ink:** the six duos as live tile-grade cards in a row — per-café identity is included, not an upsell. Line: "Your card, your ink. Six presses, ready today."
5. **Proof strip** (`--faint`, single line): "Works on any phone · Nothing to install · 5-minute setup".
6. **Pricing placeholder:** one `--surface` panel — "Simple pricing. Free while we're small." + sub "One flat price per location later. No per-stamp fees, ever." + CTA repeat.
7. **Footer:** wordmark, the pressed-G roundel (the single stamp-register brand moment in chrome, §10), contact, imprint.

Forbidden on this page: the foil gradient, "holographic", "collectible", "NFT", coin/mint vocabulary. The spectacle is shown (the demo stamp landing), never named.

---

## 9. Microcopy sheet (verbatim)

Customer-facing:
1. Join CTA: **"Get your card"** — sub: **"No app. No password. Just your email."**
2. Magic link sent: **"Check your inbox. The link works for 15 minutes."**
3. Empty wallet: **"No cards yet. The QR on the counter is the way in."**
4. QR sheet label: **"Show this to be stamped"**
5. Stamp toast: **"Stamped. 3 to go."** (always "N to go"; at N−1 the card itself carries the tension line)
6. One-away reward-line swap (card, N ≥ 4 only): **"One more. Next one's on us."**
7. Completion toast: **"Full card. It's already yours. Your next one's already started."**
8. Receipt block: **"ON THE HOUSE"** / *reward line* / code / **"SHOW THIS AT THE COUNTER"** / **"No rush — it keeps."**
9. Redeemed state: **"Redeemed. See you for the next one."**
10. Expired QR (customer side): **"That code just expired. It refreshes on its own — show it again."**

Staff-facing (plain, fast):
11. Stamp result: **"Stamped — 6/9"**
12. Completion result: **"Card full. Give them the good one."**
13. Voucher redeem: **"Voucher good — one on the house."** / already used: **"Already redeemed — [date]."**
14. Daily limit hit: **"Already stamped today."**

System:
15. Generic error: **"Something hiccuped. Try again."**
16. Camera permission: **"We need the camera to scan. It stays on this phone."**
17. Onboarding done: **"You're live. Print the QR and put it by the till."**

---

## 10. Brand identity

- **Wordmark:** GLYPH, Anton, flat `--text`, quiet in all chrome. No chrome gradient, no treatment, ever, in this product.
- **Brand mark = the mechanic (steal, Mintmark, translated to rubber-stamp register):** a small circular pressed-**G** roundel — the ring + Anton G, drawn with the same `#ink-rough`/`#ink-erode` recipe. Used as: favicon, empty-state motif, and the loading spinner (an empty ring that takes the G stamp on loop; reduced-motion: static stamped roundel).
- **Accent system:** the three-meanings law of §2d, verbatim.

---

## 11. CI: extend `check_floor.py`

Engineers must add to `/Users/alex/dev/glyph/tools/check_floor.py` (it already has the luminance/ratio machinery and a THEME_PRESET contrast check):
1. Assert the full §2b duo table: for every preset, `ink:field ≥ 4.5` and multiplied-stamp-on-field ≥ 3.0 (compute the multiply blend result of `--stampink` over `--field`, then ratio vs `--field`).
2. Grep-gate the foil: the conic-gradient stops (`#00e5ff`, `#7a3cff`, `#ff2d9b`, `#ff8a00`, `#b6ff00` together) may appear only in the `FoilSeal` component file. Any other occurrence fails the build.
3. Grep-gate `Math.random` in `src/components/StampCard*` and the stamp SVG module (deterministic rendering only).
4. Existing checks stay: no runtime network, reduced-motion block present, `:focus-visible` present.

Run `python3 tools/check_floor.py` after every visual change; it is a pre-commit gate.

---

## 12. Explicit DON'Ts (taste guardrails — crossing any of these is a design regression, not a preference)

1. **No foil outside the completion seal.** Not on buttons, not on the landing, not on tiles, not "just this once" for a promo. One shiny landing-page button collapses the entire reward economy.
2. **No rainbow at rest.** The seal rests desaturated, grained, glyph-overprinted. The sheen sweep runs once, at landing.
3. **No ink-colored text on a stamp mark; no sub-full-opacity text** (the two decorative exemptions in §2b.3 only).
4. **No photographic or skeuomorphic texture:** no wood, no coffee-ring PNGs, no paper photos, no handwriting fonts, no drop-cap flourishes. Everything procedural.
5. **No animated filters, no animated box-shadow, no animated blend modes.** Transform, opacity, background-position only.
6. **No filters, blends, grain, or stamp SVGs in wallet tiles** — tile mode renders dots. ≤ 15 nodes.
7. **`--accent` never touches the card; `--stampink` and `--foil` never touch the chrome.** (Lint rule §2d.)
8. **No card flip.** The voucher is the receipt; the earned grid stays visible.
9. **The QR never sits on the card** (the tilting object); it lives on the vessel sheet below.
10. **No `Math.random` in card rendering** — jitter, density, and seeds are hash-deterministic; the card is a stable object, not a slot machine.
11. **One-away treatment never fires for N < 4.**
12. **Card hierarchy never inverts:** venue name > reward > slots > count > serial.
13. **No gloss, bevels, chrome, scanlines, glow, or HUD telemetry in the app chrome** — the vessel disappears; the card is the spectacle.
14. **No crypto/NFT/collectible vocabulary anywhere user-facing.** Show the foil; never name it.
15. **Merchants pick presets and glyphs, never raw hexes.** New duos enter only through the CI-gated table.
16. **Cormorant italic: two lines total** (reward line, receipt completion line). It is a grace note.
17. **Protect the dead beat** (980–1180ms in the crescendo). Do not fill it. Anticipation is the point.

---

## 13. Known risks accepted (with owners' counter-moves already specified)

- **Per-stamp filter cost on mid-tier Android:** profile the focused card on real cheap hardware before ship; sanctioned fallback = pre-baked eroded paths at build time (§5). The tile grid is immune by architecture.
- **Riso is fashionable and may date:** presets are data — a refresh is a JSON table edit, not a rewrite.
- **Stamp latency (~3–4s polling):** acceptable in a queue; SSE later if it grates. The press choreography starts on confirmation, never speculatively.
- **AA grows with the preset table:** every addition is CI-gated (§11.1).

*A quiet dark room. A bright printed card. Nine matte presses — then the receipt prints, and there's foil.*