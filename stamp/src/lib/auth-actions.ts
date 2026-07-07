"use server";

import { signIn, signOut } from "@/lib/auth";
import { emailSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { redirect } from "next/navigation";

/**
 * Server actions the login page and headers call. Auth.js handles the
 * verification-token dance; we only validate + rate-limit the front door.
 */

export async function loginWithEmail(formData: FormData): Promise<void> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    redirect("/login?error=invalid-email");
  }
  const email = parsed.data;

  // Per-email limit stops targeted mailbox bombing; the coarse global limit
  // stops one client spraying the whole address space (each distinct email
  // is a fresh per-email bucket, so alone it never trips).
  const limited = rateLimit(`login:${email}`, 3, 10 * 60 * 1000);
  const globalLimited = rateLimit("login:__global__", 30, 10 * 60 * 1000);
  if (!limited.ok || !globalLimited.ok) {
    redirect("/login?error=too-many-requests");
  }

  const nextRaw = formData.get("next");
  // Only same-origin relative paths — never an open redirect.
  const next =
    typeof nextRaw === "string" && /^\/(?!\/)/.test(nextRaw) ? nextRaw : "/wallet";

  await signIn("resend", { email, redirectTo: next });
}

export async function logout(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
