"use client";

/**
 * CardClient — the live side of /wallet/[cardId] (DESIGN-SPEC §7b).
 *
 * - Focused StampCard fed by live state; when the 3s poll sees stampCount
 *   rise (or completedCount tick over) the §6a/§6b choreography plays
 *   inside StampCard — this component only moves the props.
 * - Rotating QR on a vessel sheet BELOW the card: mint on mount, re-mint
 *   ~8s before expiry, pause while the tab is hidden, quiet §9.10 copy if
 *   a refresh fails, back off on 429.
 * - Earned vouchers dock below the QR sheet as field-ground receipts.
 * - Show-code mode: on short viewports the card compresses to a 64px
 *   header strip (CSS media query + client toggle); a landing stamp
 *   re-expands it so the choreography is never invisible.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { StampCard, resolveCardTheme } from "@/components/StampCard";
import { QrCode } from "@/components/QrCode";
import { formatVoucherCode } from "@/lib/vouchers";

type CSSVars = CSSProperties & Record<`--${string}`, string>;

interface VoucherView {
  id: string;
  code: string;
  rewardText: string;
}

interface PollResponse {
  card: { id: string; stampCount: number; completedCount: number; updatedAt: string };
  vouchers: { id: string; code: string; rewardText: string; earnedAt: string }[];
}

interface CardClientProps {
  cardId: string;
  businessName: string;
  rewardText: string;
  stampsRequired: number;
  theme: unknown;
  initialStampCount: number;
  initialCompletedCount: number;
  initialVouchers: VoucherView[];
}

const POLL_MS = 3000;
const REMINT_LEAD_MS = 8000;
const MINT_RETRY_MS = 5000;
const MINT_BACKOFF_429_MS = 15000;
const POLL_FAILURES_BEFORE_STOP = 3;

/* --------------------------------------------------------------------------
   Countdown — isolated so its 500ms tick never re-renders the card or QR.
   Thin --accent depleting ring (the one place accent appears on this
   screen); ring animates only with motion allowed, mono seconds always.
   -------------------------------------------------------------------------- */
function Countdown({
  expiresAt,
  mintedAt,
  reduced,
}: {
  expiresAt: number | null;
  mintedAt: number | null;
  reduced: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const C = 2 * Math.PI * 12;
  let text = "—";
  let frac = 1;
  if (expiresAt !== null && mintedAt !== null) {
    const remaining = Math.max(0, expiresAt - now);
    text = `${Math.ceil(remaining / 1000)}s`;
    if (!reduced) frac = remaining / Math.max(1, expiresAt - mintedAt);
  }

  return (
    <div className="flex items-center justify-center gap-2.5">
      <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden="true" className="flex-none">
        <circle cx="14" cy="14" r="12" fill="none" stroke="var(--border)" strokeWidth="2.5" />
        <circle
          cx="14"
          cy="14"
          r="12"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
          transform="rotate(-90 14 14)"
          style={reduced ? undefined : { transition: "stroke-dashoffset .5s linear" }}
        />
      </svg>
      <span className="font-mono text-[13px] tabular-nums text-[color:var(--muted)]">
        {text}
      </span>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Docked receipt — field-ground, reuses the object-layer receipt classes
   (stamp-card.css ships with StampCard). No foil here: the seal belongs to
   the completion receipt only (§2c, §12.1).
   -------------------------------------------------------------------------- */
function DockedReceipt({
  voucher,
  field,
  ink,
}: {
  voucher: VoucherView;
  field: string;
  ink: string;
}) {
  const style: CSSVars = { "--field": field, "--ink": ink, margin: "0 auto" };
  return (
    <aside className="sc-receipt" style={style}>
      <span className="sc-grain" aria-hidden="true" />
      <p className="sc-receipt-title">ON THE HOUSE</p>
      <p className="sc-receipt-line">{voucher.rewardText}</p>
      <p className="sc-code">{formatVoucherCode(voucher.code)}</p>
      <p className="sc-receipt-hint">SHOW THIS AT THE COUNTER</p>
      <p className="sc-receipt-keep">No rush — it keeps.</p>
    </aside>
  );
}

/* ======================================================================== */

export default function CardClient({
  cardId,
  businessName,
  rewardText,
  stampsRequired,
  theme,
  initialStampCount,
  initialCompletedCount,
  initialVouchers,
}: CardClientProps) {
  const resolved = resolveCardTheme(theme);

  // live card state
  const [live, setLive] = useState({
    stampCount: initialStampCount,
    completedCount: initialCompletedCount,
  });
  const [vouchers, setVouchers] = useState<VoucherView[]>(initialVouchers);
  const [justEarned, setJustEarned] = useState<VoucherView | null>(null);

  // QR token state
  const [token, setToken] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [mintedAt, setMintedAt] = useState<number | null>(null);
  const [mintFailed, setMintFailed] = useState(false);
  // Terminal mint refusal (paused program, revoked card, signed out): the
  // server said no in a way retrying can't fix — stop the loop, say why.
  const [mintStopped, setMintStopped] = useState<string | null>(null);

  // chrome state
  const [pollDown, setPollDown] = useState(false);
  const [expanded, setExpanded] = useState(false); // show-code mode override
  const [reduced, setReduced] = useState(false);

  const liveRef = useRef(live);
  const expiresAtRef = useRef<number | null>(null);
  const knownVoucherIds = useRef<Set<string>>(new Set(initialVouchers.map((v) => v.id)));
  const voucherKey = useRef(initialVouchers.map((v) => v.id).join(","));
  const mintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failures = useRef(0);
  const stopped = useRef(false);
  const pollInFlight = useRef(false);
  const lastAppliedTs = useRef<number | null>(null);

  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(m.matches);
    const onChange = () => setReduced(m.matches);
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, []);

  /* ---------------------------------------------------------------- token */
  const scheduleMint = useCallback((ms: number, fn: () => void) => {
    if (mintTimer.current) clearTimeout(mintTimer.current);
    mintTimer.current = setTimeout(fn, ms);
  }, []);

  const mint = useCallback(async () => {
    if (document.hidden) return; // paused; re-mint on visibilitychange
    // The quiet §9.10 line only appears once the on-screen code is truly dead.
    const markFailure = () => {
      const exp = expiresAtRef.current;
      if (exp === null || exp <= Date.now()) setMintFailed(true);
    };
    try {
      const res = await fetch(`/api/cards/${cardId}/stamp-token`, { method: "POST" });
      if (res.status === 429) {
        // back off to the next rate-limit window, quietly
        markFailure();
        scheduleMint(MINT_BACKOFF_429_MS, () => void mint());
        return;
      }
      if (
        res.status === 401 ||
        res.status === 403 ||
        res.status === 404 ||
        res.status === 409
      ) {
        // Permanent refusals — retrying every 5s only hammers the server
        // and lies to the customer. Stop; "Try again" clears this state.
        const body = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        expiresAtRef.current = null;
        setToken(null);
        setExpiresAt(null);
        setMintedAt(null);
        setMintFailed(false);
        setMintStopped(
          body?.error?.code === "PROGRAM_INACTIVE"
            ? "This stamp card is paused right now — ask at the counter."
            : "This card isn't available right now.",
        );
        return;
      }
      if (!res.ok) throw new Error("mint failed");
      const data = (await res.json()) as { token: string; expiresAt: string };
      const exp = Date.parse(data.expiresAt);
      expiresAtRef.current = exp;
      setToken(data.token);
      setExpiresAt(exp);
      setMintedAt(Date.now());
      setMintFailed(false);
      scheduleMint(Math.max(exp - Date.now() - REMINT_LEAD_MS, 4000), () => void mint());
    } catch {
      markFailure();
      scheduleMint(MINT_RETRY_MS, () => void mint());
    }
  }, [cardId, scheduleMint]);

  /* ----------------------------------------------------------------- poll */
  const poll = useCallback(async () => {
    if (document.hidden || stopped.current) return;
    if (pollInFlight.current) return; // never overlap a slow response
    pollInFlight.current = true;
    try {
      const res = await fetch(`/api/cards/${cardId}`);
      if (!res.ok) throw new Error("poll failed");
      const data = (await res.json()) as PollResponse;
      failures.current = 0;

      // Out-of-order guard: a response older than one already applied would
      // rewind state and replay the choreography. Drop it.
      const ts = Date.parse(data.card.updatedAt);
      if (lastAppliedTs.current !== null && ts < lastAppliedTs.current) return;
      lastAppliedTs.current = ts;

      const prev = liveRef.current;
      const next = {
        stampCount: data.card.stampCount,
        completedCount: data.card.completedCount,
      };
      const completedNow = next.completedCount > prev.completedCount;
      const stampedNow = next.stampCount > prev.stampCount;

      if (completedNow) {
        // the voucher that just appeared feeds the receipt in the crescendo
        const fresh =
          data.vouchers.find((v) => !knownVoucherIds.current.has(v.id)) ??
          data.vouchers[0] ??
          null;
        if (fresh) {
          setJustEarned({ id: fresh.id, code: fresh.code, rewardText: fresh.rewardText });
        }
      }
      if (completedNow || stampedNow) setExpanded(true); // the show must be visible
      for (const v of data.vouchers) knownVoucherIds.current.add(v.id);

      if (completedNow || stampedNow || next.stampCount !== prev.stampCount) {
        liveRef.current = next;
        setLive(next);
      }

      const key = data.vouchers.map((v) => v.id).join(",");
      if (key !== voucherKey.current) {
        voucherKey.current = key;
        setVouchers(
          data.vouchers.map((v) => ({ id: v.id, code: v.code, rewardText: v.rewardText })),
        );
      }
    } catch {
      failures.current += 1;
      if (failures.current >= POLL_FAILURES_BEFORE_STOP) {
        stopped.current = true;
        setPollDown(true); // stop politely
      }
    } finally {
      pollInFlight.current = false;
    }
  }, [cardId]);

  const retry = useCallback(() => {
    failures.current = 0;
    stopped.current = false;
    setPollDown(false);
    setMintStopped(null);
    void poll();
    void mint();
  }, [poll, mint]);

  /* ------------------------------------------------------------ lifecycle */
  useEffect(() => {
    void mint();
    void poll();
    const pollId = setInterval(() => void poll(), POLL_MS);
    const onVisibility = () => {
      if (document.hidden) {
        if (mintTimer.current) clearTimeout(mintTimer.current);
      } else {
        void mint(); // re-mint on return; the old code may have died meanwhile
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(pollId);
      if (mintTimer.current) clearTimeout(mintTimer.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [mint, poll]);

  /* --------------------------------------------------------------- render */
  // The completion receipt on the card shows the just-earned voucher; keep
  // it out of the dock so it isn't on screen twice.
  const docked = vouchers.filter((v) => v.id !== justEarned?.id);

  const stripStyle: CSSVars = {
    "--field": resolved.field,
    "--ink": resolved.ink,
    background: "var(--field)",
    color: "var(--ink)",
  };

  return (
    <div className="flex w-full flex-col items-center">
      {/* Show-code mode (§7b): compressed 64px header strip, short viewports only */}
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-expanded={expanded}
        className={
          expanded
            ? "hidden"
            : "hidden h-16 w-full max-w-[360px] items-center justify-between rounded-[14px] px-5 text-left shadow-[0_12px_28px_-14px_rgba(0,0,0,.8)] [@media(max-height:700px)]:flex"
        }
        style={stripStyle}
      >
        <span
          className="truncate text-[17px] uppercase leading-none"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {businessName}
        </span>
        <span
          className="ml-3 flex-none text-[17px] leading-none opacity-85"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {live.stampCount}/{stampsRequired}
        </span>
      </button>

      <div className={expanded ? "w-full" : "w-full [@media(max-height:700px)]:hidden"}>
        <StampCard
          businessName={businessName}
          rewardText={rewardText}
          stampsRequired={stampsRequired}
          stampCount={live.stampCount}
          completedCount={live.completedCount}
          theme={theme}
          mode="focus"
          voucher={justEarned ? { code: justEarned.code, rewardText: justEarned.rewardText } : null}
          className="mx-auto"
        />
      </div>

      {/* QR sheet — vessel, never the object (§7b). Below the card, always. */}
      <section className="panel mt-6 w-full max-w-[360px]" aria-label="Stamp code">
        <p className="label text-center">Show this to be stamped</p>
        <div className="mx-auto mt-4 w-fit rounded-2xl bg-white p-4">
          {token ? (
            <QrCode value={token} size={196} color="#0a0c10" label="Your stamp code" />
          ) : (
            <div style={{ width: 196, height: 196 }} aria-hidden="true" />
          )}
        </div>
        <div className="mt-4">
          <Countdown expiresAt={expiresAt} mintedAt={mintedAt} reduced={reduced} />
        </div>
        {mintStopped ? (
          <div className="mt-3 flex flex-col items-center gap-2.5">
            <p role="status" className="text-center text-[13px] text-[color:var(--muted)]">
              {mintStopped}
            </p>
            <button type="button" className="btn btn-ghost" onClick={retry}>
              Try again
            </button>
          </div>
        ) : null}
        {mintFailed && !mintStopped ? (
          <p role="status" className="mt-3 text-center text-[13px] text-[color:var(--muted)]">
            That code just expired. It refreshes on its own — show it again.
          </p>
        ) : null}
        {pollDown ? (
          <div className="mt-3 flex flex-col items-center gap-2.5">
            <p role="status" className="text-center text-[13px] text-[color:var(--muted)]">
              Something hiccuped. Try again.
            </p>
            <button type="button" className="btn btn-ghost" onClick={retry}>
              Try again
            </button>
          </div>
        ) : null}
      </section>

      {/* Earned receipts dock below the QR sheet, newest first (§7b) */}
      {docked.length > 0 ? (
        <section className="mt-8 flex w-full flex-col gap-6" aria-label="Your rewards">
          {docked.map((v) => (
            <DockedReceipt key={v.id} voucher={v} field={resolved.field} ink={resolved.ink} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
