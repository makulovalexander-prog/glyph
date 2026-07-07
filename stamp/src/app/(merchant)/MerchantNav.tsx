"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Merchant sub-nav under the AppHeader — Dashboard / Scan / Settings.
 * Active link takes --accent (interaction color, vessel only — §2d).
 * Hidden on /onboarding: the till tools appear once there is a business.
 */
const LINKS: ReadonlyArray<{ href: string; label: string }> = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/scan", label: "Scan" },
  { href: "/dashboard/settings", label: "Settings" },
];

export function MerchantNav() {
  const pathname = usePathname();
  if (pathname.startsWith("/onboarding")) return null;

  return (
    <nav className="merchant-nav" aria-label="Merchant">
      {LINKS.map(({ href, label }) => {
        const active =
          href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
