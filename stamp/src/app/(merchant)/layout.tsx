import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/lib/auth";
import { MerchantNav } from "./MerchantNav";

/**
 * (merchant) layout — pure vessel, zero spectacle (DESIGN-SPEC §7d).
 * Enforces session only; /onboarding lives in this group, so membership is
 * checked per page (via getMerchantContext in ./merchant.ts), never here.
 */
export default async function MerchantLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/dashboard");

  return (
    <>
      {/* Merchant chrome styles — vessel register only (plain CSS per contract). */}
      <style>{`
        .merchant-nav { display:flex; align-items:center; gap:22px; height:46px; padding:0 20px; border-bottom:1px solid var(--border); }
        .merchant-nav a { padding:4px 2px; font-family:var(--font-ui); font-size:14px; font-weight:600; color:var(--muted); text-decoration:none; transition:color .15s var(--ease-hover); }
        .merchant-nav a:hover { color:var(--text); }
        .merchant-nav a[aria-current="page"] { color:var(--accent); }

        .m-main { width:100%; max-width:920px; margin:0 auto; padding:32px 20px 80px; }
        .m-section { display:flex; flex-direction:column; gap:20px; }
        .m-title { font-family:var(--font-display); font-weight:700; font-size:clamp(24px,4vw,32px); line-height:1.05; text-transform:uppercase; letter-spacing:.01em; color:var(--text); }
        .m-h2 { font-family:var(--font-ui); font-size:17px; font-weight:600; color:var(--text); }
        .m-sub { font-size:15px; color:var(--muted); }
        .m-hint { font-size:13px; color:var(--faint); }
        .m-status { font-size:13.5px; color:var(--muted); min-height:1.2em; margin:0; }

        .m-stats { display:grid; grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:12px; }
        .m-stat { display:flex; flex-direction:column; gap:8px; padding:18px 20px; }
        .m-stat-num { font-family:var(--font-display); font-weight:700; font-size:28px; line-height:1; color:var(--text); }
        .m-cta { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; }

        .scan-stage { position:relative; height:min(62vh,520px); border-radius:16px; overflow:hidden; border:1px solid var(--border); background:var(--surface-2); }
        .scan-cam { position:absolute; inset:0; }
        .scan-stage [data-scanner-message] { position:absolute; left:16px; right:16px; bottom:16px; margin:0; padding:12px 16px; border-radius:12px; border:1px solid var(--border); background:var(--surface); color:var(--muted); font-size:14px; text-align:center; }
        .scan-banner { position:absolute; inset:0; z-index:2; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:24px; background:var(--surface); text-align:center; }
        .scan-banner-title { font-size:24px; font-weight:600; line-height:1.25; color:var(--text); margin:0; }
        .scan-banner-detail { font-size:16px; color:var(--muted); margin:0; }
        .scan-next { margin-top:14px; font-size:16px; padding:14px 26px; }
        .scan-manual { display:flex; align-items:flex-end; gap:12px; flex-wrap:wrap; }
        .scan-manual .field { flex:1; min-width:220px; }

        .team-list { display:flex; flex-direction:column; margin:0; padding:0; list-style:none; }
        .team-row { display:flex; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid var(--border); }
        .team-row:last-child { border-bottom:0; padding-bottom:0; }
        .team-mail { flex:1; min-width:0; overflow-wrap:anywhere; font-size:15px; color:var(--text); }

        .preset-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(128px,1fr)); gap:10px; }
        .tile-btn { display:flex; flex-direction:column; gap:6px; padding:8px; border:1px solid var(--border); border-radius:14px; background:none; cursor:pointer; text-align:left; transition:border-color .15s var(--ease-hover); }
        .tile-btn:hover:not(:disabled) { border-color:rgba(255,255,255,.16); }
        .tile-btn.is-selected { border-color:var(--accent); }
        .tile-btn:disabled { opacity:.55; cursor:default; }
        .tile-btn .sc-root { display:block; width:100%; }
        .tile-name { font-size:12px; font-weight:600; color:var(--muted); padding-left:2px; }
        .tile-btn.is-selected .tile-name { color:var(--accent); }

        .glyph-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(56px,1fr)); gap:8px; }
        .glyph-btn { padding:0; border:1px solid var(--border); border-radius:12px; background:none; cursor:pointer; transition:border-color .15s var(--ease-hover); }
        .glyph-btn:hover:not(:disabled) { border-color:rgba(255,255,255,.16); }
        .glyph-btn.is-selected { border-color:var(--accent); }
        .glyph-btn:disabled { opacity:.55; cursor:default; }
        .glyph-chip { display:block; padding:6px; border-radius:11px; }
        .glyph-chip svg { display:block; width:100%; height:auto; }

        .ink-layout { display:grid; grid-template-columns:minmax(0,340px) minmax(0,1fr); gap:24px; align-items:start; }
        @media (max-width:760px) { .ink-layout { grid-template-columns:1fr; } }
        .preview-slot { display:flex; justify-content:center; }

        .form-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:14px; }
        .check-row { display:flex; align-items:center; gap:10px; font-size:15px; color:var(--text); cursor:pointer; }
        .check-row input { width:18px; height:18px; accent-color:var(--accent); }
        .panel-stack { display:flex; flex-direction:column; gap:16px; }
        .row-end { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }

        .stepper { display:flex; align-items:center; gap:14px; }
        .stepper-num { font-family:var(--font-display); font-weight:700; font-size:28px; min-width:2ch; text-align:center; color:var(--text); }
        .stepper .btn { width:42px; height:42px; padding:0; font-size:18px; }
        .tile-lg { display:block; width:100%; max-width:320px; }
        .wizard-actions { display:flex; justify-content:space-between; gap:12px; }
      `}</style>
      <MerchantNav />
      <main className="m-main">{children}</main>
    </>
  );
}
