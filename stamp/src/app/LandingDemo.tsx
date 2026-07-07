"use client";

/**
 * Landing hero demo (Slice C, DESIGN-SPEC §8.2 right column).
 *
 * The one heavy card on the page: the fluoro Café Kranz card in focus mode.
 * A small driver presses the 7th stamp (6/9 → 7/9) every ~6s so the §6a
 * landing choreography plays on loop, then quietly rewinds.
 *
 * SSR state and prefers-reduced-motion: the static one-away card (8/9) —
 * hot stampink ring + "One more. Next one's on us." The tension state sells
 * the product standing still (§8.2).
 *
 * The whole demo is aria-hidden: it is decorative, and the looping toast
 * must never reach a screen reader every six seconds.
 */

import { useEffect, useState } from "react";
import { StampCard } from "@/components/StampCard";

const DEMO_THEME = { preset: "fluoro", glyph: "croissant" } as const;

/** ms before the SSR one-away card rewinds to 6/9 and the loop starts */
const REWIND_MS = 900;
/** half-cycle: 6→7 (press) … 3s … 7→6 (reset) … 3s … press again (~6s loop) */
const HALF_LOOP_MS = 3000;

export default function LandingDemo() {
  // SSR + reduced-motion state: one away, standing still.
  const [count, setCount] = useState(8);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");

    let rewind: ReturnType<typeof setTimeout> | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;
    let pressed = false;

    const stop = () => {
      if (rewind) clearTimeout(rewind);
      if (interval) clearInterval(interval);
      rewind = null;
      interval = null;
      pressed = false;
    };

    const sync = () => {
      stop();
      if (media.matches) {
        // §6c parity: no loop, no press — the static one-away card.
        setCount(8);
        return;
      }
      rewind = setTimeout(() => {
        setCount(6);
        interval = setInterval(() => {
          pressed = !pressed;
          setCount(pressed ? 7 : 6);
        }, HALF_LOOP_MS);
      }, REWIND_MS);
    };

    sync();
    media.addEventListener("change", sync);
    return () => {
      stop();
      media.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div className="landing-demo" aria-hidden="true">
      <StampCard
        mode="focus"
        businessName="Café Kranz"
        rewardText="10th coffee’s on us"
        stampsRequired={9}
        stampCount={count}
        completedCount={2}
        theme={DEMO_THEME}
        className="landing-demo-card"
      />
    </div>
  );
}
