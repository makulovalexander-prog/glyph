import type { Metadata } from "next";
import { loginWithEmail } from "@/lib/auth-actions";
import "../landing.css";

/**
 * /login (Slice C, DESIGN-SPEC §7c) — one centered vessel panel, one email
 * input, magic link via the loginWithEmail server action. The action
 * validates + rate-limits and bounces back here with ?error=… on trouble;
 * we show a quiet inline line, never an alarm.
 */

export const metadata: Metadata = {
  title: "Sign in — Glyph",
};

const ERROR_LINES: Record<string, string> = {
  "invalid-email": "That email doesn’t look right. Check it and try again.",
  "too-many-requests":
    "A few links went out already. Give it a few minutes, then try again.",
};

const GENERIC_ERROR = "Something hiccuped. Try again.";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "";
  const error = typeof params.error === "string" ? params.error : "";
  const errorLine = error ? (ERROR_LINES[error] ?? GENERIC_ERROR) : null;

  return (
    <main className="auth-main">
      <div className="panel auth-panel">
        <h1 className="auth-title">Sign in</h1>
        <p className="auth-sub">No app. No password. Just your email.</p>

        {errorLine && (
          <p className="auth-error" role="alert">
            {errorLine}
          </p>
        )}

        <form action={loginWithEmail} className="auth-form">
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              required
            />
          </div>
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <button type="submit" className="btn btn-primary">
            Send the link
          </button>
        </form>
      </div>
    </main>
  );
}
