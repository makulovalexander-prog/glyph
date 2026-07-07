"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Scanner } from "@/components/Scanner";
import { normalizeVoucherCode } from "@/lib/vouchers";

/**
 * Till scanner: glyph1.* stamp tokens → POST /api/stamps, glyphv.* voucher
 * codes → POST /api/vouchers/redeem, plus a manual code fallback. Result
 * banners are pure vessel (--text on --surface, hairline — never green,
 * never stampink, never foil; DESIGN-SPEC §7d). Scanning pauses while a
 * banner shows; big "next" button, auto-resume after 2.5s.
 */

const STAMP_PREFIX = "glyph1.";
const VOUCHER_PREFIX = "glyphv.";
const AUTO_RESUME_MS = 2500;
// A consumed code usually stays in front of the lens after the banner
// clears; without this window the very next decode re-submits it and the
// staff sees a bogus "already stamped" right after a successful one.
const SAME_CODE_IGNORE_MS = 8000;

interface Banner {
  title: string;
  detail?: string;
}

interface StampResponse {
  result: "STAMPED" | "COMPLETED";
  card: { stampCount: number; stampsRequired: number };
  program: { name: string; rewardText: string };
}

interface RedeemResponse {
  voucher: { code: string; rewardText: string; business: string };
}

type ApiResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

async function postJson<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const err =
        json && typeof json === "object" && "error" in json
          ? (json as { error?: { code?: string; message?: string } }).error
          : undefined;
      return { ok: false, code: err?.code ?? "UNKNOWN", message: err?.message ?? "" };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, code: "NETWORK", message: "" };
  }
}

/** Error envelope → staff-side banner copy (DESIGN-SPEC §9, staff strings). */
function errorBanner(code: string, message: string): Banner {
  switch (code) {
    case "TOKEN_USED":
      return { title: "That code was already stamped" };
    case "TOKEN_EXPIRED":
      return { title: "Code expired — ask them to refresh" };
    case "TOKEN_INVALID":
      return { title: "That code didn't read right — try again" };
    case "DAILY_LIMIT":
      return { title: "Already stamped today." };
    case "PROGRAM_INACTIVE":
      return { title: "This program is paused", detail: "Turn it back on in settings." };
    case "CARD_NOT_FOUND":
      return { title: "That card no longer exists" };
    case "FORBIDDEN":
      return { title: "That card belongs to a different business" };
    case "RATE_LIMITED":
      return { title: message || "Too fast — give it a moment" };
    case "ALREADY_REDEEMED":
      return { title: message ? `${message}.` : "Already redeemed." };
    case "NOT_FOUND":
      return { title: "No reward with that code" };
    default:
      return { title: "Something hiccuped. Try again." };
  }
}

export function ScanClient() {
  const [banner, setBanner] = useState<Banner | null>(null);
  const [pending, setPending] = useState(false);
  const [manual, setManual] = useState("");
  const busyRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCode = useRef<{ text: string; at: number } | null>(null);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  function resume() {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = null;
    busyRef.current = false;
    setBanner(null);
  }

  function showBanner(b: Banner) {
    setBanner(b);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(resume, AUTO_RESUME_MS);
  }

  async function submitStamp(token: string) {
    setPending(true);
    const r = await postJson<StampResponse>("/api/stamps", { token });
    setPending(false);
    if (r.ok) {
      if (r.data.result === "COMPLETED") {
        showBanner({
          title: "Card full. Give them the good one.",
          detail: r.data.program.rewardText,
        });
      } else {
        showBanner({
          title: `Stamped — ${r.data.card.stampCount}/${r.data.card.stampsRequired}`,
        });
      }
    } else {
      showBanner(errorBanner(r.code, r.message));
    }
  }

  async function redeem(code: string) {
    setPending(true);
    const r = await postJson<RedeemResponse>("/api/vouchers/redeem", { code });
    setPending(false);
    if (r.ok) {
      showBanner({
        title: "Voucher good — one on the house.",
        detail: r.data.voucher.rewardText,
      });
    } else {
      showBanner(errorBanner(r.code, r.message));
    }
  }

  function handleCode(text: string) {
    if (busyRef.current) return;
    const code = text.trim();
    const now = Date.now();
    if (
      lastCode.current &&
      lastCode.current.text === code &&
      now - lastCode.current.at < SAME_CODE_IGNORE_MS
    ) {
      return; // same physical code still in frame — not a new scan
    }
    lastCode.current = { text: code, at: now };
    if (code.startsWith(STAMP_PREFIX)) {
      busyRef.current = true;
      void submitStamp(code);
    } else if (code.startsWith(VOUCHER_PREFIX)) {
      busyRef.current = true;
      void redeem(normalizeVoucherCode(code.slice(VOUCHER_PREFIX.length)));
    }
    // Anything else isn't ours — keep scanning.
  }

  function onManualSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busyRef.current) return;
    const code = normalizeVoucherCode(manual);
    if (code.length < 4) return;
    busyRef.current = true;
    setManual("");
    void redeem(code);
  }

  return (
    <div className="m-section">
      <div className="scan-stage">
        <Scanner
          onCode={handleCode}
          paused={pending || banner !== null}
          className="scan-cam"
        />
        {banner && (
          <div className="scan-banner" role="status" aria-live="assertive">
            <p className="scan-banner-title">{banner.title}</p>
            {banner.detail && <p className="scan-banner-detail">{banner.detail}</p>}
            <button type="button" className="btn btn-primary scan-next" onClick={resume}>
              Scan the next one
            </button>
          </div>
        )}
      </div>

      <p className="m-hint">We need the camera to scan. It stays on this phone.</p>

      <form className="panel scan-manual" onSubmit={onManualSubmit}>
        <div className="field">
          <label htmlFor="voucher-code">Voucher code</label>
          <input
            id="voucher-code"
            className="input"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="ABCD-2345"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
          />
        </div>
        <button
          type="submit"
          className="btn btn-ghost"
          disabled={pending || normalizeVoucherCode(manual).length < 4}
        >
          Redeem
        </button>
      </form>
    </div>
  );
}
