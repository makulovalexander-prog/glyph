import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { resolveCardTheme } from "@/lib/card-theme";
import { getMerchantContext } from "../../merchant";
import { SettingsClient } from "./SettingsClient";

/**
 * /dashboard/settings — vessel forms (DESIGN-SPEC §7d): program, team,
 * card ink, and the counter-QR print sheet.
 */
export default async function SettingsPage() {
  const ctx = await getMerchantContext();
  if (!ctx) redirect("/onboarding");

  if (!ctx.program) {
    // A business without a program shouldn't happen via onboarding; keep the
    // page standing instead of crashing.
    return (
      <section className="m-section">
        <h1 className="m-title">Settings</h1>
        <div className="panel">
          <p className="m-sub">Something hiccuped. Try again.</p>
        </div>
      </section>
    );
  }

  const memberships = await db.membership.findMany({
    where: { businessId: ctx.business.id },
    include: { user: { select: { email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  const theme = resolveCardTheme(ctx.business.theme);

  return (
    <section className="m-section">
      <header>
        <p className="label">{ctx.business.name}</p>
        <h1 className="m-title">Settings</h1>
      </header>
      <SettingsClient
        business={{ id: ctx.business.id, name: ctx.business.name, slug: ctx.business.slug }}
        program={{
          id: ctx.program.id,
          name: ctx.program.name,
          rewardText: ctx.program.rewardText,
          stampsRequired: ctx.program.stampsRequired,
          dailyStampLimit: ctx.program.dailyStampLimit,
          active: ctx.program.active,
        }}
        theme={{ preset: theme.preset, glyph: theme.glyph }}
        members={memberships.map((m) => ({
          id: m.id,
          role: m.role,
          email: m.user.email ?? "",
          name: m.user.name,
          isMe: m.userId === ctx.userId,
        }))}
        isOwner={ctx.membership.role === "OWNER"}
      />
    </section>
  );
}
