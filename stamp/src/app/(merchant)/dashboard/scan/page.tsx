import { redirect } from "next/navigation";
import { getMerchantContext } from "../../merchant";
import { ScanClient } from "./ScanClient";

/**
 * /dashboard/scan — the till tool (DESIGN-SPEC §7d): full-bleed camera,
 * matte chrome, big targets, fast. The show happens on the customer's phone.
 */
export default async function ScanPage() {
  const ctx = await getMerchantContext();
  if (!ctx) redirect("/onboarding");

  return (
    <section className="m-section">
      <header>
        <p className="label">{ctx.business.name}</p>
        <h1 className="m-title">Scan</h1>
      </header>
      <ScanClient />
    </section>
  );
}
