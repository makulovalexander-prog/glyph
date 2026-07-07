"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { StampCard } from "@/components/StampCard";
import { QrCode } from "@/components/QrCode";
import {
  CARD_PRESETS,
  CARD_PRESET_IDS,
  GLYPH_IDS,
  type CardPreset,
  type GlyphId,
} from "@/lib/card-theme";

/**
 * Settings — three vessel panels (program / team / card ink) plus the
 * counter-QR print sheet (black-on-white utility, DESIGN-SPEC §7d).
 * The ink pickers are exported and reused by onboarding (same slice).
 */

type CSSVars = CSSProperties & Record<`--${string}`, string>;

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

const GENERIC_ERROR = "Something hiccuped. Try again.";

/* --------------------------------------------------------------------------
   Glyph previews for the picker grid — ring + silhouette on the preset field,
   through the shared #ink-rough filter (mounted once at app root). The
   silhouettes mirror the curated library in StampCard (Slice B).
   -------------------------------------------------------------------------- */

function initialLetter(businessName: string): string {
  const match = businessName.toUpperCase().match(/[A-Z]/);
  return match?.[0] ?? "A";
}

function glyphSilhouette(glyph: GlyphId, businessName: string): ReactNode {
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
        </>
      );
    case "pizza":
      return (
        <>
          <path d="M36 16 L53 50 Q36 57 19 50 Z" fill="currentColor" />
          <circle cx="32" cy="34" r="3" fill="var(--field)" />
          <circle cx="42" cy="38" r="3" fill="var(--field)" />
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
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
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

const PRESET_LABELS: Record<CardPreset, string> = {
  espresso: "Espresso",
  fluoro: "Fluoro",
  transit: "Transit",
  matcha: "Matcha",
  tangerine: "Tangerine",
  paper: "Paper",
};

const GLYPH_LABELS: Record<GlyphId, string> = {
  cup: "Cup",
  bean: "Bean",
  croissant: "Croissant",
  bagel: "Bagel",
  pizza: "Pizza slice",
  ramen: "Ramen bowl",
  book: "Book",
  bike: "Bike",
  flower: "Flower",
  sun: "Sun",
  star: "Star",
  initial: "Your initial",
};

function GlyphPreview({
  glyph,
  field,
  stampink,
  businessName,
}: {
  glyph: GlyphId;
  field: string;
  stampink: string;
  businessName: string;
}) {
  const style: CSSVars = { background: field, color: stampink, "--field": field };
  return (
    <span className="glyph-chip" style={style} aria-hidden="true">
      <svg viewBox="0 0 72 72" focusable="false">
        <g filter="url(#ink-rough)">
          <circle cx="36" cy="36" r="29" fill="none" stroke="currentColor" strokeWidth="3.2" />
          {glyphSilhouette(glyph, businessName)}
        </g>
      </svg>
    </span>
  );
}

/* --------------------------------------------------------------------------
   Shared pickers (also used by onboarding).
   -------------------------------------------------------------------------- */

export function PresetPicker({
  value,
  glyph,
  businessName,
  rewardText,
  stampsRequired,
  onSelect,
  disabled,
}: {
  value: CardPreset;
  glyph: GlyphId;
  businessName: string;
  rewardText: string;
  stampsRequired: number;
  onSelect: (preset: CardPreset) => void;
  disabled?: boolean;
}) {
  const stampCount = Math.min(3, Math.max(1, stampsRequired - 2));
  return (
    <div className="preset-grid" aria-label="Pick your ink">
      {CARD_PRESET_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={`tile-btn${value === id ? " is-selected" : ""}`}
          aria-pressed={value === id}
          onClick={() => onSelect(id)}
          disabled={disabled}
        >
          <StampCard
            mode="tile"
            businessName={businessName}
            rewardText={rewardText}
            stampsRequired={stampsRequired}
            stampCount={stampCount}
            theme={{ preset: id, glyph }}
          />
          <span className="tile-name">{PRESET_LABELS[id]}</span>
        </button>
      ))}
    </div>
  );
}

export function GlyphPicker({
  value,
  preset,
  businessName,
  onSelect,
  disabled,
}: {
  value: GlyphId;
  preset: CardPreset;
  businessName: string;
  onSelect: (glyph: GlyphId) => void;
  disabled?: boolean;
}) {
  const duo = CARD_PRESETS[preset];
  return (
    <div className="glyph-grid" aria-label="Pick your stamp">
      {GLYPH_IDS.map((g) => (
        <button
          key={g}
          type="button"
          className={`glyph-btn${value === g ? " is-selected" : ""}`}
          aria-pressed={value === g}
          aria-label={GLYPH_LABELS[g]}
          title={GLYPH_LABELS[g]}
          onClick={() => onSelect(g)}
          disabled={disabled}
        >
          <GlyphPreview glyph={g} field={duo.field} stampink={duo.stampink} businessName={businessName} />
        </button>
      ))}
    </div>
  );
}

/** The one heavy card on the page — a focus-mode live preview. */
export function CardPreview({
  businessName,
  rewardText,
  stampsRequired,
  preset,
  glyph,
}: {
  businessName: string;
  rewardText: string;
  stampsRequired: number;
  preset: CardPreset;
  glyph: GlyphId;
}) {
  return (
    <div className="preview-slot">
      <StampCard
        mode="focus"
        businessName={businessName}
        rewardText={rewardText}
        stampsRequired={stampsRequired}
        stampCount={Math.min(3, Math.max(1, stampsRequired - 2))}
        completedCount={2}
        theme={{ preset, glyph }}
      />
    </div>
  );
}

/* --------------------------------------------------------------------------
   Settings proper.
   -------------------------------------------------------------------------- */

export interface SettingsMember {
  id: string;
  role: "OWNER" | "STAFF";
  email: string;
  name: string | null;
  isMe: boolean;
}

interface SettingsProps {
  business: { id: string; name: string; slug: string };
  program: {
    id: string;
    name: string;
    rewardText: string;
    stampsRequired: number;
    dailyStampLimit: number;
    active: boolean;
  };
  theme: { preset: CardPreset; glyph: GlyphId };
  members: SettingsMember[];
  isOwner: boolean;
}

function useStatus(): [string, (s: string) => void] {
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const show = (s: string) => {
    setStatus(s);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(""), 3000);
  };
  return [status, show];
}

export function SettingsClient({ business, program, theme, members, isOwner }: SettingsProps) {
  /* --- section 1: program --- */
  const [name, setName] = useState(program.name);
  const [rewardText, setRewardText] = useState(program.rewardText);
  const [stampsRequired, setStampsRequired] = useState(program.stampsRequired);
  const [dailyStampLimit, setDailyStampLimit] = useState(program.dailyStampLimit);
  const [active, setActive] = useState(program.active);
  const [savingProgram, setSavingProgram] = useState(false);
  const [programStatus, showProgramStatus] = useStatus();

  async function saveProgram(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingProgram) return;
    setSavingProgram(true);
    const r = await api("PATCH", `/api/programs/${program.id}`, {
      name: name.trim(),
      rewardText: rewardText.trim(),
      stampsRequired,
      dailyStampLimit,
      active,
    });
    setSavingProgram(false);
    showProgramStatus(r.ok ? "Saved." : r.message || GENERIC_ERROR);
  }

  /* --- section 2: team --- */
  const [team, setTeam] = useState<SettingsMember[]>(members);
  const [staffEmail, setStaffEmail] = useState("");
  const [addingStaff, setAddingStaff] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [teamStatus, showTeamStatus] = useStatus();

  async function addStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = staffEmail.trim().toLowerCase();
    if (addingStaff || !email) return;
    setAddingStaff(true);
    const r = await api<{
      membership: { id: string; role: "OWNER" | "STAFF"; user: { email: string | null; name: string | null } };
    }>("POST", `/api/business/${business.id}/staff`, { email });
    setAddingStaff(false);
    if (r.ok) {
      const m = r.data.membership;
      setTeam((prev) => [
        ...prev,
        { id: m.id, role: m.role, email: m.user.email ?? email, name: m.user.name, isMe: false },
      ]);
      setStaffEmail("");
      showTeamStatus("Added. They sign in with that email.");
    } else {
      showTeamStatus(r.message || GENERIC_ERROR);
    }
  }

  async function removeStaff(membershipId: string) {
    if (removing) return;
    setRemoving(membershipId);
    const r = await api("DELETE", `/api/business/${business.id}/staff/${membershipId}`, undefined);
    setRemoving(null);
    if (r.ok) {
      setTeam((prev) => prev.filter((m) => m.id !== membershipId));
      showTeamStatus("Removed.");
    } else {
      showTeamStatus(r.message || GENERIC_ERROR);
    }
  }

  /* --- section 3: card ink --- */
  const [preset, setPreset] = useState<CardPreset>(theme.preset);
  const [glyph, setGlyph] = useState<GlyphId>(theme.glyph);
  const [inkStatus, showInkStatus] = useStatus();
  const themeSaveSeq = useRef(0);

  async function saveTheme(nextPreset: CardPreset, nextGlyph: GlyphId) {
    const prev = { preset, glyph };
    const seq = ++themeSaveSeq.current;
    setPreset(nextPreset);
    setGlyph(nextGlyph);
    const r = await api("PATCH", `/api/business/${business.id}`, {
      theme: { preset: nextPreset, glyph: nextGlyph },
    });
    // A newer pick has since gone out — its result owns the UI now; letting
    // this stale response roll back would clobber the newer selection.
    if (seq !== themeSaveSeq.current) return;
    if (r.ok) {
      showInkStatus("Saved.");
    } else {
      setPreset(prev.preset);
      setGlyph(prev.glyph);
      showInkStatus(r.message || GENERIC_ERROR);
    }
  }

  /* --- print block --- */
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  const joinUrl = origin ? `${origin}/join/${business.slug}` : "";

  return (
    <div className="m-section">
      <style>{`
        .print-sheet { display:flex; flex-direction:column; align-items:center; gap:12px; padding:32px 24px; border-radius:12px; background:#fff; color:#000; text-align:center; }
        .print-wordmark { margin:0; font-family:var(--font-display); font-weight:700; font-size:14px; letter-spacing:.08em; text-transform:uppercase; }
        .print-name { margin:0; font-family:var(--font-display); font-weight:700; font-size:26px; line-height:1.05; text-transform:uppercase; }
        .print-line { margin:0; font-size:16px; font-weight:600; }
        .print-url { margin:0; font-family:var(--font-mono); font-size:12px; }
        @media print {
          body::before, body::after { display:none !important; }
          body * { visibility:hidden; }
          #qr-print-sheet, #qr-print-sheet * { visibility:visible; }
          #qr-print-sheet { position:fixed; inset:0; z-index:9999; border-radius:0; justify-content:center; background:#fff; color:#000; }
        }
      `}</style>

      {/* 1 — Program */}
      <form className="panel panel-stack" onSubmit={saveProgram}>
        <h2 className="m-h2">Program</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="p-name">Program name</label>
            <input
              id="p-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              disabled={!isOwner}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="p-reward">Reward</label>
            <input
              id="p-reward"
              className="input"
              value={rewardText}
              onChange={(e) => setRewardText(e.target.value)}
              maxLength={120}
              placeholder="10th coffee's on us"
              disabled={!isOwner}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="p-stamps">Stamps to earn it</label>
            <select
              id="p-stamps"
              className="input"
              value={stampsRequired}
              onChange={(e) => setStampsRequired(Number(e.target.value))}
              disabled={!isOwner}
            >
              {Array.from({ length: 19 }, (_, i) => i + 2).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="p-limit">Stamps per day, per card</label>
            <select
              id="p-limit"
              className="input"
              value={dailyStampLimit}
              onChange={(e) => setDailyStampLimit(Number(e.target.value))}
              disabled={!isOwner}
            >
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            disabled={!isOwner}
          />
          Active — customers can collect stamps
        </label>
        <div className="row-end">
          <button type="submit" className="btn btn-primary" disabled={!isOwner || savingProgram}>
            {savingProgram ? "Saving…" : "Save"}
          </button>
          <p className="m-status" role="status">
            {programStatus}
          </p>
        </div>
        {!isOwner && <p className="m-hint">Only the owner can change the program.</p>}
      </form>

      {/* 2 — Team */}
      <section className="panel panel-stack" aria-label="Team">
        <h2 className="m-h2">Team</h2>
        <ul className="team-list">
          {team.map((m) => (
            <li key={m.id} className="team-row">
              <span className="team-mail">
                {m.name ? `${m.name} · ${m.email}` : m.email}
                {m.isMe ? " (you)" : ""}
              </span>
              <span className="badge">{m.role === "OWNER" ? "Owner" : "Staff"}</span>
              {isOwner && !m.isMe && m.role !== "OWNER" && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void removeStaff(m.id)}
                  disabled={removing === m.id}
                >
                  {removing === m.id ? "Removing…" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ul>
        {isOwner ? (
          <form className="scan-manual" onSubmit={addStaff}>
            <div className="field">
              <label htmlFor="staff-email">Add staff by email</label>
              <input
                id="staff-email"
                className="input"
                type="email"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="them@cafe.example"
                autoComplete="off"
              />
            </div>
            <button
              type="submit"
              className="btn btn-ghost"
              disabled={addingStaff || !staffEmail.trim()}
            >
              {addingStaff ? "Adding…" : "Add to the team"}
            </button>
          </form>
        ) : (
          <p className="m-hint">Only the owner can change the team.</p>
        )}
        <p className="m-status" role="status">
          {teamStatus}
        </p>
      </section>

      {/* 3 — Card ink */}
      <section className="panel panel-stack" aria-label="Card ink">
        <h2 className="m-h2">Card ink</h2>
        <div className="ink-layout">
          <CardPreview
            businessName={business.name}
            rewardText={rewardText || program.rewardText}
            stampsRequired={stampsRequired}
            preset={preset}
            glyph={glyph}
          />
          <div className="panel-stack">
            <span className="label">Pick your ink</span>
            <PresetPicker
              value={preset}
              glyph={glyph}
              businessName={business.name}
              rewardText={rewardText || program.rewardText}
              stampsRequired={stampsRequired}
              onSelect={(p) => void saveTheme(p, glyph)}
              disabled={!isOwner}
            />
            <span className="label">Pick your stamp</span>
            <GlyphPicker
              value={glyph}
              preset={preset}
              businessName={business.name}
              onSelect={(g) => void saveTheme(preset, g)}
              disabled={!isOwner}
            />
            <p className="m-status" role="status">
              {inkStatus}
            </p>
            {!isOwner && <p className="m-hint">Only the owner can change the ink.</p>}
          </div>
        </div>
      </section>

      {/* Print block */}
      <section className="panel panel-stack" id="print" aria-label="Counter QR">
        <div className="m-cta">
          <div>
            <h2 className="m-h2">The counter QR</h2>
            <p className="m-sub">Print it and put it by the till.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            Print
          </button>
        </div>
        <div className="print-sheet" id="qr-print-sheet">
          <p className="print-wordmark">Glyph</p>
          <h3 className="print-name">{business.name}</h3>
          {joinUrl ? (
            <QrCode
              value={joinUrl}
              size={220}
              color="#000"
              label={`QR code that opens the ${business.name} stamp card`}
            />
          ) : (
            <div style={{ width: 220, height: 220 }} aria-hidden="true" />
          )}
          <p className="print-line">Scan for your stamp card</p>
          <p className="print-url">{joinUrl.replace(/^https?:\/\//, "")}</p>
        </div>
      </section>
    </div>
  );
}
