import { redirect } from "next/navigation";
import { getMerchantContext } from "../merchant";
import { OnboardingClient } from "./OnboardingClient";

/**
 * /onboarding — the setup wizard (DESIGN-SPEC §7d, §9.17). If the user
 * already has a business, this page is not for them.
 */
export default async function OnboardingPage() {
  const ctx = await getMerchantContext();
  if (ctx) redirect("/dashboard");

  return (
    <section className="m-section" style={{ maxWidth: 720, margin: "0 auto", width: "100%" }}>
      <header>
        <p className="label">Setup</p>
        <h1 className="m-title">Set up your card</h1>
      </header>
      <OnboardingClient />
    </section>
  );
}
