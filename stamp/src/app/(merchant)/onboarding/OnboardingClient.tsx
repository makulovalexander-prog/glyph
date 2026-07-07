"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { StampCard } from "@/components/StampCard";
import type { CardPreset, GlyphId } from "@/lib/card-theme";
import {
  CardPreview,
  GlyphPicker,
  PresetPicker,
} from "../dashboard/settings/SettingsClient";

/**
 * Onboarding wizard: place → reward (live tile-grade card) → ink → live.
 * POST /api/business, then PATCH the theme. SLUG_TAKEN retries once without
 * a slug (the server suffixes); we never send one in the first place.
 */

type Step = 0 | 1 | 2 | "done";

const GENERIC_ERROR = "Something hiccuped. Try again.";

type ApiResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

async function api<T>(method: string, path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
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

interface CreateResponse {
  business: { id: string; slug: string };
  program: { id: string };
}

export function OnboardingClient() {
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [rewardText, setRewardText] = useState("");
  const [stampsRequired, setStampsRequired] = useState(9);
  const [preset, setPreset] = useState<CardPreset>("espresso");
  const [glyph, setGlyph] = useState<GlyphId>("initial");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const previewName = name.trim() || "Your place";
  const previewReward = rewardText.trim() || "The reward goes here";

  const nameValid = name.trim().length >= 2;
  const rewardValid = rewardText.trim().length >= 3;

  async function createBusiness() {
    if (pending) return;
    setPending(true);
    setError("");

    const body = {
      name: name.trim(),
      tagline: tagline.trim() || undefined,
      rewardText: rewardText.trim(),
      stampsRequired,
    };

    let r = await api<CreateResponse>("POST", "/api/business", body);
    if (!r.ok && r.code === "SLUG_TAKEN") {
      // Server suffixes slugs itself; one more try without a slug.
      r = await api<CreateResponse>("POST", "/api/business", body);
    }
    if (!r.ok) {
      setError(r.message || GENERIC_ERROR);
      setPending(false);
      return;
    }

    // Set the chosen ink; the card falls back to espresso/initial if this
    // hiccups, and the merchant can change it any time in settings.
    await api("PATCH", `/api/business/${r.data.business.id}`, {
      theme: { preset, glyph },
    });

    setPending(false);
    setStep("done");
  }

  function onStepSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 0 && nameValid) setStep(1);
    else if (step === 1 && rewardValid) setStep(2);
    else if (step === 2) void createBusiness();
  }

  if (step === "done") {
    return (
      <div className="panel panel-stack">
        <h2 className="m-h2">You&rsquo;re live. Print the QR and put it by the till.</h2>
        <p className="m-sub">
          Customers scan it once — the card lives in their browser.
        </p>
        <div className="row-end">
          <Link href="/dashboard/settings#print" className="btn btn-primary">
            Print the counter QR
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            Go to the dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="panel panel-stack" onSubmit={onStepSubmit}>
      <span className="label">Step {step + 1} of 3</span>

      {step === 0 && (
        <>
          <h2 className="m-h2">Your place</h2>
          <div className="field">
            <label htmlFor="ob-name">Name</label>
            <input
              id="ob-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Café Kranz"
              maxLength={60}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ob-tagline">Tagline (optional)</label>
            <input
              id="ob-tagline"
              className="input"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Coffee, records, no wifi"
              maxLength={80}
            />
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <h2 className="m-h2">The reward</h2>
          <div className="field">
            <label htmlFor="ob-reward">What do they earn?</label>
            <input
              id="ob-reward"
              className="input"
              value={rewardText}
              onChange={(e) => setRewardText(e.target.value)}
              placeholder="10th coffee's on us"
              maxLength={120}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <span className="label" id="ob-stamps-label">
              Stamps to earn it
            </span>
            <div className="stepper" role="group" aria-labelledby="ob-stamps-label">
              <button
                type="button"
                className="btn btn-ghost"
                aria-label="Fewer stamps"
                onClick={() => setStampsRequired((n) => Math.max(2, n - 1))}
                disabled={stampsRequired <= 2}
              >
                −
              </button>
              <span className="stepper-num" aria-live="polite">
                {stampsRequired}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                aria-label="More stamps"
                onClick={() => setStampsRequired((n) => Math.min(20, n + 1))}
                disabled={stampsRequired >= 20}
              >
                +
              </button>
            </div>
          </div>
          <StampCard
            mode="tile"
            businessName={previewName}
            rewardText={previewReward}
            stampsRequired={stampsRequired}
            stampCount={Math.min(3, Math.max(1, stampsRequired - 2))}
            theme={{ preset, glyph }}
            className="tile-lg"
          />
        </>
      )}

      {step === 2 && (
        <>
          <h2 className="m-h2">Your ink</h2>
          <div className="ink-layout">
            <CardPreview
              businessName={previewName}
              rewardText={previewReward}
              stampsRequired={stampsRequired}
              preset={preset}
              glyph={glyph}
            />
            <div className="panel-stack">
              <span className="label">Pick your ink</span>
              <PresetPicker
                value={preset}
                glyph={glyph}
                businessName={previewName}
                rewardText={previewReward}
                stampsRequired={stampsRequired}
                onSelect={setPreset}
              />
              <span className="label">Pick your stamp</span>
              <GlyphPicker
                value={glyph}
                preset={preset}
                businessName={previewName}
                onSelect={setGlyph}
              />
            </div>
          </div>
        </>
      )}

      {error && (
        <p className="m-status" role="alert">
          {error}
        </p>
      )}

      <div className="wizard-actions">
        {step > 0 ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setStep((step - 1) as Step)}
            disabled={pending}
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={pending || (step === 0 && !nameValid) || (step === 1 && !rewardValid)}
        >
          {step === 2 ? (pending ? "Setting up…" : "Create your card") : "Next"}
        </button>
      </div>
    </form>
  );
}
