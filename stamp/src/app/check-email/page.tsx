import type { Metadata } from "next";
import Link from "next/link";
import "../landing.css";

/**
 * /check-email (Slice C) — Auth.js verify-request page. The magic link is
 * out; one quiet panel says so (DESIGN-SPEC §9.2 verbatim) and notes that
 * the link opens on this device.
 */

export const metadata: Metadata = {
  title: "Check your inbox — Glyph",
};

export default function CheckEmailPage() {
  return (
    <main className="auth-main">
      <div className="panel auth-panel">
        <h1 className="auth-title">Check your inbox.</h1>
        <p className="auth-sub">The link works for 15 minutes.</p>
        <p className="auth-note">
          Open the link on this device — that’s where your card will live.
        </p>
        <Link href="/login" className="link auth-back">
          Use a different email
        </Link>
      </div>
    </main>
  );
}
