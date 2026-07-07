import Link from "next/link";
import { StampCard } from "@/components/StampCard";
import type { CardPreset } from "@/lib/card-theme";
import LandingDemo from "./LandingDemo";
import "./landing.css";

/**
 * Landing page (Slice C, DESIGN-SPEC §8) — merchant pitch, vessel register.
 * The only object-register elements on the page are the demo StampCards.
 * No foil anywhere here (§12.1). Signed-in users still see this page; the
 * global AppHeader gives them Wallet / Dashboard.
 */

/* The six curated duos as live tile-grade swatches (§8.4). Counts vary so
   the row reads as six real cards mid-life, not six identical chips. */
const INK_TILES: { preset: CardPreset; name: string; stamps: number }[] = [
  { preset: "espresso", name: "Espresso", stamps: 6 },
  { preset: "fluoro", name: "Fluoro", stamps: 4 },
  { preset: "transit", name: "Transit", stamps: 7 },
  { preset: "matcha", name: "Matcha", stamps: 3 },
  { preset: "tangerine", name: "Tangerine", stamps: 5 },
  { preset: "paper", name: "Paper", stamps: 2 },
];

export default function LandingPage() {
  return (
    <>
      <main>
        {/* Hero (§8.2) — copy left, the one heavy demo card right */}
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="label landing-eyebrow">Loyalty for real places</p>
            <h1 className="landing-h1">The stamp card they can’t lose.</h1>
            <p className="landing-sub">
              Your regulars already carry it — it’s their phone. Glyph is your
              paper stamp card, digitized: no app to install, no hardware to
              buy, five minutes to set up.
            </p>
            <div className="landing-cta-row">
              <Link href="/onboarding" className="btn btn-primary">
                Set up your card
              </Link>
              <a href="#demo" className="btn btn-ghost">
                See a stamp land
              </a>
            </div>
          </div>
          <div className="landing-demo-col" id="demo">
            <LandingDemo />
          </div>
        </section>

        {/* How it works (§8.3) */}
        <section className="landing-section" aria-labelledby="how-heading">
          <h2 id="how-heading" className="landing-heading">
            How it works
          </h2>
          <div className="landing-how">
            <div className="panel landing-how-panel">
              <p className="label">Step 1</p>
              <p>Print the QR — it comes out of the setup wizard.</p>
            </div>
            <div className="panel landing-how-panel">
              <p className="label">Step 2</p>
              <p>They scan once — the card lives in their browser.</p>
            </div>
            <div className="panel landing-how-panel">
              <p className="label">Step 3</p>
              <p>You stamp with your phone — no hardware, ever.</p>
            </div>
          </div>
        </section>

        {/* Pick your ink (§8.4) */}
        <section className="landing-section" aria-labelledby="ink-heading">
          <h2 id="ink-heading" className="landing-heading">
            Pick your ink
          </h2>
          <p className="landing-ink-line">
            Your card, your ink. Six presses, ready today.
          </p>
          <div className="landing-inks">
            {INK_TILES.map((tile) => (
              <StampCard
                key={tile.preset}
                mode="tile"
                businessName={tile.name}
                rewardText=""
                stampsRequired={9}
                stampCount={tile.stamps}
                theme={{ preset: tile.preset }}
                className="landing-ink-tile"
              />
            ))}
          </div>
        </section>

        {/* Proof strip (§8.5) */}
        <p className="landing-proof">
          Works on any phone · Nothing to install · 5-minute setup
        </p>

        {/* Pricing placeholder (§8.6) */}
        <section className="landing-section" aria-labelledby="pricing-heading">
          <div className="panel landing-pricing-panel">
            <h2 id="pricing-heading" className="landing-pricing-title">
              Simple pricing. Free while we’re small.
            </h2>
            <p className="landing-pricing-sub">
              One flat price per location later. No per-stamp fees, ever.
            </p>
            <Link href="/onboarding" className="btn btn-primary">
              Set up your card
            </Link>
          </div>
        </section>
      </main>

      {/* Footer (§8.7) — wordmark, pressed-G roundel, contact, imprint */}
      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-brand">
            {/* pressed-G roundel — the single stamp-register brand moment in
                chrome (§10); same mark as /icon.svg, inlined without the slab */}
            <svg
              className="landing-roundel"
              width="40"
              height="40"
              viewBox="0 0 64 64"
              aria-hidden="true"
            >
              <g transform="rotate(-7 32 32)" fill="none" stroke="#E0402A">
                <circle
                  cx="32"
                  cy="32"
                  r="23"
                  strokeWidth="3.2"
                  strokeDasharray="26 2 15 1.6 22 2.6 34 2 18 1.8 30 2.2"
                />
                <path
                  d="M38 23.4 A 10.5 10.5 0 1 0 42.4 33.5 L 33.5 33.5"
                  strokeWidth="6"
                />
              </g>
            </svg>
            <span className="wordmark">Glyph</span>
          </div>
          <div className="landing-footer-meta">
            <a className="link" href="mailto:hello@glyph.cards">
              hello@glyph.cards
            </a>
            <span>Imprint coming soon.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
