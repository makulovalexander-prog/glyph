"use client";

/**
 * StampCard — the product's crown jewel (DESIGN-SPEC §2b–§6, §12).
 *
 * Renders in two registers:
 *   mode="tile"  — cheap flat slab, dots only, ≤15 nodes, no filters/blends
 *                  /stamps/animation (§7a, §12.6). Safe in server components.
 *   mode="focus" — the full object: grain, mis-registration frame, eroded
 *                  multiply stamps, the landing press (§6a), the completion
 *                  crescendo + receipt + FoilSeal (§6b).
 *
 * Deterministic (no RNG — hash-seeded jitter/density from card-theme),
 * SSR-safe (static end state, pixel-identical to a static render), and
 * reduced-motion aware (§6c). Choreography fires only on client transitions
 * (prev counts tracked in refs); never on first mount / hydration.
 */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./stamp-card.css";

/** CSSProperties that also permits `--custom` properties (typed, no casts). */
type CSSVars = CSSProperties & Record<`--${string}`, string>;

import { formatVoucherCode } from "@/lib/vouchers";
import {
  resolveCardTheme,
  stampJitter,
  stampDensity,
  type GlyphId,
  type ResolvedCardTheme,
} from "@/lib/card-theme";

export { InkDefs } from "@/components/InkDefs";
export { resolveCardTheme } from "@/lib/card-theme";

export interface StampCardProps {
  businessName: string;
  rewardText: string;
  stampsRequired: number; // 2–20
  stampCount: number; // 0..stampsRequired
  completedCount?: number; // serial strip "Nº · 3RD CARD"
  theme?: unknown; // Business.theme JSONB, resolved internally
  mode: "tile" | "focus";
  voucher?: { code: string; rewardText: string } | null;
  onSequenceEnd?: () => void;
  className?: string;
}

/* ------------------------------------------------------------------------
   Grid layout (DESIGN-SPEC §4b): columns + slot size by N.
   ------------------------------------------------------------------------ */
function gridLayout(n: number): { cols: number; slot: string } {
  if (n <= 4) return { cols: n, slot: "64px" };
  if (n <= 9) return { cols: 3, slot: "56px" };
  if (n <= 12) return { cols: 4, slot: "48px" };
  return { cols: 5, slot: "clamp(38px, 9cqw, 44px)" };
}

/* ------------------------------------------------------------------------
   Ordinals for the serial strip ("Nº 0342 · 3RD CARD").
   ------------------------------------------------------------------------ */
function ordinal(n: number): string {
  const abs = Math.abs(n);
  const tens = abs % 100;
  const ones = abs % 10;
  let suffix = "TH";
  if (tens < 11 || tens > 13) {
    if (ones === 1) suffix = "ST";
    else if (ones === 2) suffix = "ND";
    else if (ones === 3) suffix = "RD";
  }
  return `${n}${suffix}`;
}

function serialNumber(completedCount: number): string {
  // stable, human — the count of this card in the customer's run at this venue
  return String((completedCount % 10000) + 1).padStart(4, "0");
}

/* ------------------------------------------------------------------------
   Glyph library (DESIGN-SPEC §5). Filled silhouettes, 72×72 viewBox,
   centred, one colour. "initial" renders the venue's first letter in Anton.
   ------------------------------------------------------------------------ */
function initialLetter(businessName: string): string {
  const match = businessName.toUpperCase().match(/[A-Z]/);
  return match?.[0] ?? "A";
}

function glyphContent(glyph: GlyphId, businessName: string): ReactNode {
  switch (glyph) {
    case "cup":
      return (
        <>
          <path d="M24 28h20v10a10 10 0 0 1-20 0z" fill="currentColor" />
          <path d="M44 30h5a5 5 0 0 1 0 10h-5" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M28 50h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case "bean":
      return (
        <g transform="rotate(-18 36 36)">
          <ellipse cx="36" cy="36" rx="13" ry="20" fill="currentColor" />
          <path
            d="M31 22C27 30 27 42 31 50"
            fill="none"
            stroke="var(--field)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    case "croissant":
      return (
        <>
          <path d="M18 44q18-20 36 0l-5 6q-13-13-26 0z" fill="currentColor" />
          <path
            d="M16 46l-3 6M56 46l3 6"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      );
    case "bagel":
      return (
        <>
          <circle cx="36" cy="36" r="19" fill="currentColor" />
          <circle cx="36" cy="36" r="7.5" fill="var(--field)" />
          <g fill="var(--field)">
            <circle cx="30" cy="24" r="1.6" />
            <circle cx="44" cy="27" r="1.6" />
            <circle cx="48" cy="40" r="1.6" />
            <circle cx="26" cy="42" r="1.6" />
            <circle cx="38" cy="49" r="1.6" />
          </g>
        </>
      );
    case "pizza":
      return (
        <>
          <path d="M36 16 L53 50 Q36 57 19 50 Z" fill="currentColor" />
          <circle cx="32" cy="34" r="3" fill="var(--field)" />
          <circle cx="42" cy="38" r="3" fill="var(--field)" />
          <circle cx="35" cy="45" r="2.5" fill="var(--field)" />
        </>
      );
    case "ramen":
      return (
        <>
          <path d="M17 37h38c0 11-9 19-19 19s-19-8-19-19z" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none">
            <path d="M28 30c0-5 3-8 3-13" />
            <path d="M36 30c0-6 3-9 3-15" />
            <path d="M44 30c0-5 3-8 3-13" />
          </g>
        </>
      );
    case "book":
      return (
        <>
          <path
            d="M15 25c7-4 14-4 21 0 7-4 14-4 21 0v25c-7-4-14-4-21 0-7-4-14-4-21 0z"
            fill="currentColor"
          />
          <path d="M36 25v25" stroke="var(--field)" strokeWidth="2.5" />
        </>
      );
    case "bike":
      return (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="23" cy="45" r="11" />
          <circle cx="49" cy="45" r="11" />
          <path d="M23 45l10-16h12" />
          <path d="M33 29l8 16" />
          <path d="M49 45l-6-16" />
          <path d="M40 27h6" />
        </g>
      );
    case "flower":
      return (
        <>
          <g fill="currentColor">
            <circle cx="36" cy="20" r="8" />
            <circle cx="52" cy="31" r="8" />
            <circle cx="46" cy="50" r="8" />
            <circle cx="26" cy="50" r="8" />
            <circle cx="20" cy="31" r="8" />
          </g>
          <circle cx="36" cy="36" r="7" fill="var(--field)" />
        </>
      );
    case "sun":
      return (
        <>
          <circle cx="36" cy="36" r="12" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <path d="M36 12v6" />
            <path d="M36 54v6" />
            <path d="M12 36h6" />
            <path d="M54 36h6" />
            <path d="M19 19l4 4" />
            <path d="M49 49l4 4" />
            <path d="M53 19l-4 4" />
            <path d="M23 49l-4 4" />
          </g>
        </>
      );
    case "star":
      return (
        <path
          d="M36 16 L40.7 29.5 L55 29.8 L43.6 38.5 L47.8 52.2 L36 44 L24.2 52.2 L28.4 38.5 L17 29.8 L31.3 29.5 Z"
          fill="currentColor"
        />
      );
    case "initial":
    default:
      return (
        <text
          x="36"
          y="50"
          textAnchor="middle"
          fontFamily='"Anton", "Inter", system-ui, sans-serif'
          fontWeight={400}
          fontSize="42"
          fill="currentColor"
        >
          {initialLetter(businessName)}
        </text>
      );
  }
}

/** One stamp mark = ring + glyph. `erode` selects an erosion seed (or none). */
function StampMark({
  glyph,
  businessName,
  erode,
}: {
  glyph: GlyphId;
  businessName: string;
  erode: number | null;
}) {
  const inner = (
    <g filter="url(#ink-rough)">
      <circle cx="36" cy="36" r="29" fill="none" stroke="currentColor" strokeWidth="3.2" />
      {glyphContent(glyph, businessName)}
    </g>
  );
  return (
    <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
      {erode !== null ? <g filter={`url(#ink-erode-${erode})`}>{inner}</g> : inner}
    </svg>
  );
}

/* ------------------------------------------------------------------------
   FoilSeal (DESIGN-SPEC §2c). The conic-gradient appears EXACTLY ONCE in the
   whole product — here, inline. Grep-gated (§11.2). At rest it is
   desaturated, grained, and glyph-overprinted; never a raw RGB wheel.
   ------------------------------------------------------------------------ */
export function FoilSeal({
  glyph,
  businessName,
  sweeping,
}: {
  glyph: GlyphId;
  businessName: string;
  sweeping: boolean;
}) {
  const foil: CSSProperties = {
    background:
      "conic-gradient(from 210deg, #00e5ff, #7a3cff, #ff2d9b, #ff8a00, #b6ff00, #00e5ff)",
  };
  return (
    <div className="sc-seal" aria-hidden="true">
      <div className="sc-seal-foil" style={foil} />
      <div className="sc-seal-grain" />
      <div className="sc-seal-glyph">
        <svg viewBox="0 0 72 72" focusable="false">
          {glyphContent(glyph, businessName)}
        </svg>
      </div>
      <div className={`sc-seal-sheen${sweeping ? " is-sweeping" : ""}`} />
    </div>
  );
}

/* ------------------------------------------------------------------------
   Timer bag — schedule choreography beats, always cleanable.
   ------------------------------------------------------------------------ */
function useTimers() {
  const ref = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => {
    for (const t of ref.current) clearTimeout(t);
    ref.current = [];
  };
  const at = (ms: number, fn: () => void) => {
    ref.current.push(setTimeout(fn, ms));
  };
  return { at, clear };
}

/* ======================================================================== */

export function StampCard(props: StampCardProps) {
  const {
    businessName,
    rewardText,
    stampsRequired,
    stampCount,
    completedCount = 0,
    theme,
    mode,
    voucher,
    onSequenceEnd,
    className,
  } = props;

  const resolved: ResolvedCardTheme = resolveCardTheme(theme);
  const themeStyle: CSSVars = {
    "--field": resolved.field,
    "--ink": resolved.ink,
    "--stampink": resolved.stampink,
  };

  // --- tile mode: cheap, static, server-safe. No hooks path divergence: the
  // hooks below still run, but they no-op for tile (mode gate in the effect).
  const layout = gridLayout(stampsRequired);

  // choreography state (focus only)
  const [reduced, setReduced] = useState(false);
  const [landingSlot, setLandingSlot] = useState<number | null>(null);
  const [hit, setHit] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [prevCountLabel, setPrevCountLabel] = useState<string>("");
  const [reinking, setReinking] = useState(false);
  const [fillOverride, setFillOverride] = useState<number | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [serialFull, setSerialFull] = useState(false);
  const [sheen, setSheen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [swapReward, setSwapReward] = useState(false);
  const [toast, setToast] = useState<{ text: string; wrap: boolean } | null>(null);
  // Wear-pattern seed: lags completedCount so the earned grid's erosion
  // doesn't mutate mid-crescendo when the counter increments (§5).
  const [seedBase, setSeedBase] = useState(completedCount);

  const prevStamp = useRef<number | null>(null);
  const prevCompleted = useRef<number | null>(null);
  const timers = useTimers();
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // reduced-motion (client only)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(m.matches);
    const onChange = () => setReduced(m.matches);
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, []);

  const vibrate = () => {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(35);
      } catch {
        /* haptics unavailable — silent */
      }
    }
  };

  const showToast = (text: string, wrap: boolean, holdMs: number) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, wrap });
    toastTimer.current = setTimeout(() => setToast(null), holdMs);
  };

  // Detect transitions and drive choreography (focus mode only, client only).
  useEffect(() => {
    const lastStamp = prevStamp.current;
    const lastCompleted = prevCompleted.current;
    // first mount / hydration: record baseline, never animate
    if (lastStamp === null || lastCompleted === null) {
      prevStamp.current = stampCount;
      prevCompleted.current = completedCount;
      return;
    }
    const completedNow = completedCount > lastCompleted;
    const stampedNow = stampCount > lastStamp;
    prevStamp.current = stampCount;
    prevCompleted.current = completedCount;

    if (mode !== "focus") return;

    if (completedNow) {
      runCompletion();
    } else if (stampedNow) {
      runLanding(lastStamp);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stampCount, completedCount, mode]);

  // cleanup on unmount
  useEffect(() => {
    return () => {
      timers.clear();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remaining = Math.max(0, stampsRequired - stampCount);
  const willBeOneAway = stampsRequired >= 4 && stampCount === stampsRequired - 1;

  // A new sequence must never inherit a half-finished one: if a landing (or
  // second completion) interrupts an in-flight crescendo, the cleared timers
  // would otherwise leave fillOverride/serialFull stuck at N/N forever.
  function resetSequence() {
    timers.clear();
    setLandingSlot(null);
    setHit(false);
    setRolling(false);
    setSwapReward(false);
    setReinking(false);
    setFillOverride(null);
    setSerialFull(false);
    setRefreshing(false);
    setSheen(false);
  }

  function runLanding(prev: number) {
    resetSequence();
    setSeedBase(completedCount);
    const slot = stampCount - 1; // newest filled slot (0-based)
    setPrevCountLabel(String(prev));

    if (reduced) {
      // §6c: everything appears final instantly; toast still shows 2.2s
      showToast(`Stamped. ${remaining} to go.`, false, 2200);
      return;
    }

    setLandingSlot(slot);
    setRolling(true);
    timers.at(300, () => {
      setHit(true);
      vibrate();
    });
    timers.at(480, () => setHit(false));
    if (willBeOneAway) timers.at(560, () => setSwapReward(true));
    timers.at(560, () => showToast(`Stamped. ${remaining} to go.`, false, 2200));
    timers.at(760, () => {
      setLandingSlot(null);
      setRolling(false);
      setSwapReward(false);
    });
  }

  function runCompletion() {
    resetSequence();
    const n = stampsRequired;
    setFillOverride(n); // show the earned N/N grid through the crescendo
    setPrevCountLabel(String(Math.max(0, n - 1)));

    if (reduced) {
      // §6c: 9/9 + FULL CARD instantly; receipt extended; sheen frozen.
      // The fresh card must still be revealed (information parity) — hold
      // the earned grid for a readable beat, then settle to 0/N.
      setSerialFull(true);
      setShowReceipt(true);
      setSheen(false);
      showToast("Full card. It's already yours. Your next one's already started.", true, 2600);
      timers.at(2600, () => {
        setFillOverride(null);
        setSerialFull(false);
        setSeedBase(completedCount);
        onSequenceEnd?.();
      });
      return;
    }

    // beat 1: the ninth press
    setLandingSlot(n - 1);
    timers.at(300, () => {
      setHit(true);
      vibrate();
    });
    timers.at(480, () => setHit(false));
    // beat 2: odometer to N/N + serial → FULL CARD
    timers.at(420, () => setRolling(true));
    timers.at(620, () => {
      setSerialFull(true);
      setLandingSlot(null);
    });
    // beat 3: re-ink pass (staggered handled in CSS via class on all slots)
    timers.at(620, () => setReinking(true));
    timers.at(980, () => {
      setReinking(false);
      setRolling(false);
    });
    // beat 4: 980–1180 dead beat — nothing scheduled (protected §12.17)
    // beat 5: receipt prints
    timers.at(1180, () => setShowReceipt(true));
    // beat 6: seal lands (mounted with receipt) — beat 7: one sheen sweep
    timers.at(1960, () => setSheen(true));
    // beat 8: code + toast, crossfade card to fresh 0/N
    timers.at(2460, () => {
      setFillOverride(null); // reveal fresh stampCount (0)
      setSerialFull(false);
      setSeedBase(completedCount); // wear reseeds only once the old grid is gone
      setRefreshing(true);
      showToast("Full card. It's already yours. Your next one's already started.", true, 2600);
    });
    timers.at(2760, () => {
      setRefreshing(false);
      onSequenceEnd?.();
    });
  }

  /* ----------------------------------------------------------------------
     TILE MODE (§7a) — dots only, ≤15 nodes, no filters/blends/animation.
     ---------------------------------------------------------------------- */
  if (mode === "tile") {
    const dots: ReactNode[] = [];
    for (let i = 0; i < stampsRequired; i++) {
      dots.push(
        <span key={i} className={`sc-dot${i < stampCount ? " is-filled" : ""}`} />
      );
    }
    return (
      <div className={`sc-root${className ? ` ${className}` : ""}`}>
        <article
          className="stamp-card"
          data-mode="tile"
          style={themeStyle}
          aria-label={`${businessName}, ${stampCount} of ${stampsRequired} stamps`}
        >
          <div className="sc-tile-head">
            <h3 className="sc-name">{businessName}</h3>
            <span className="sc-tile-count">
              {stampCount}/{stampsRequired}
            </span>
          </div>
          <div className="sc-dots" aria-hidden="true">
            {dots}
          </div>
        </article>
      </div>
    );
  }

  /* ----------------------------------------------------------------------
     FOCUS MODE (§4–§6).
     ---------------------------------------------------------------------- */
  const displayFilled = fillOverride ?? stampCount;
  const displayCount = fillOverride ?? stampCount;
  const isComplete = fillOverride !== null && serialFull;
  const state = isComplete ? "complete" : willBeOneAway ? "one-away" : "active";
  const rewardLine =
    state === "one-away" ? "One more. Next one's on us." : rewardText;

  const gridStyle: CSSVars = {
    "--cols": String(layout.cols),
    "--slot": layout.slot,
  };

  const cardId = `${businessName}:${seedBase}`;

  const slots: ReactNode[] = [];
  for (let i = 0; i < stampsRequired; i++) {
    const filled = i < displayFilled;
    const isNext = !filled && i === displayFilled; // next empty slot
    const isLanding = landingSlot === i;
    const isReinking = reinking && filled;

    let stampLayers: ReactNode = null;
    if (filled) {
      const j = stampJitter(i);
      const dens = stampDensity(cardId, i);
      const erode = i % 3;
      const stampStyle: CSSVars = {
        "--rot": `${j.rotate}deg`,
        "--dx": `${j.dx}px`,
        "--dy": `${j.dy}px`,
        "--dens": String(dens),
      };
      stampLayers = (
        <>
          <span className="sc-bleed" aria-hidden="true">
            <StampMark glyph={resolved.glyph} businessName={businessName} erode={null} />
          </span>
          <span className="sc-ghost" aria-hidden="true">
            <StampMark glyph={resolved.glyph} businessName={businessName} erode={null} />
          </span>
          <span className="sc-stamp" style={stampStyle}>
            <StampMark glyph={resolved.glyph} businessName={businessName} erode={erode} />
          </span>
          <span
            className="sc-reink"
            aria-hidden="true"
            style={
              // stagger the re-ink left→right (§6b beat 3): 30ms base / 50ms ≤480px
              { animationDelay: `${i * 30}ms` } as CSSProperties
            }
          >
            <StampMark glyph={resolved.glyph} businessName={businessName} erode={null} />
          </span>
        </>
      );
    }

    const slotClass = [
      "sc-slot",
      isNext ? "next" : "",
      isLanding ? "is-landing" : "",
      isReinking ? "is-reinking" : "",
    ]
      .filter(Boolean)
      .join(" ");

    slots.push(
      <div key={i} className={slotClass} aria-hidden="true">
        <span className="sc-ring">
          {!filled && <span className="sc-num">{i + 1}</span>}
        </span>
        {stampLayers}
      </div>
    );
  }

  const serialText = serialFull
    ? "FULL CARD"
    : `Nº ${serialNumber(completedCount)} · ${ordinal(completedCount + 1)} CARD`;

  return (
    <div className={`sc-root sc-root--focus${className ? ` ${className}` : ""}`}>
      <article
        className={[
          "stamp-card",
          hit ? "is-hit" : "",
          refreshing ? "is-refreshing" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        data-mode="focus"
        data-state={state}
        style={themeStyle}
      >
        <span className="sc-grain" aria-hidden="true" />
        <span className="sc-frame" aria-hidden="true" />

        <header className="sc-header">
          <h3 className="sc-name">{businessName}</h3>
          <p className={`sc-reward${swapReward ? " is-swapping" : ""}`}>{rewardLine}</p>
        </header>

        <div
          className="sc-grid"
          role="img"
          aria-label={`${displayCount} of ${stampsRequired} stamps`}
          style={gridStyle}
        >
          {slots}
        </div>

        <footer className="sc-strip">
          <span className={`sc-count${rolling ? " is-rolling" : ""}`}>
            <span className="sc-count-roll" data-prev={rolling ? prevCountLabel : undefined}>
              {displayCount}
            </span>
            <span className="sc-of">/{stampsRequired}</span>
          </span>
          <span className="sc-serial">{serialText}</span>
        </footer>
      </article>

      {showReceipt && (
        <aside
          className={`sc-receipt${reduced ? "" : " is-printing"}`}
          role="status"
          aria-live="polite"
        >
          <span className="sc-grain" aria-hidden="true" />
          <p className="sc-receipt-title">ON THE HOUSE</p>
          <p className="sc-receipt-line">{voucher?.rewardText ?? rewardText}</p>
          <FoilSeal
            glyph={resolved.glyph}
            businessName={businessName}
            sweeping={sheen && !reduced}
          />
          <p className="sc-code">
            {voucher ? formatVoucherCode(voucher.code) : "————————"}
          </p>
          <p className="sc-receipt-hint">SHOW THIS AT THE COUNTER</p>
          <p className="sc-receipt-keep">No rush — it keeps.</p>
        </aside>
      )}

      {toast && (
        <div className="sc-toast" role="status" aria-live="polite" data-wrap={String(toast.wrap)}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
