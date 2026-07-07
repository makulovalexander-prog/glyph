import NextAuth from "next-auth";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";

/**
 * Passwordless magic-link auth for both audiences (customers and merchants).
 * Merchant-ness is a Membership row, not a user role — one auth system.
 *
 * Sessions are JWTs so the app tier stays stateless (scale = add instances);
 * the Prisma adapter is still required for magic-link verification tokens.
 *
 * Without RESEND_API_KEY the magic link is printed to the server console —
 * the whole app runs locally with zero external accounts.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: {
    signIn: "/login",
    verifyRequest: "/check-email",
  },
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM ?? "Glyph <login@glyph.local>",
      async sendVerificationRequest({ identifier, url, provider }) {
        if (!process.env.RESEND_API_KEY) {
          console.log(`\n[glyph-stamp] Magic link for ${identifier}:\n${url}\n`);
          return;
        }
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: provider.from,
            to: identifier,
            subject: "Your Glyph sign-in link",
            text: `Sign in to Glyph:\n\n${url}\n\nThis link expires in 24 hours. If you didn't request it, ignore this email.`,
          }),
        });
        if (!res.ok) {
          throw new Error(`Resend error: ${res.status} ${await res.text()}`);
        }
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub && session.user) session.user.id = token.sub;
      return session;
    },
  },
});
