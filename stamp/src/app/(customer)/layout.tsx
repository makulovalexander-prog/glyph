import type { ReactNode } from "react";

/**
 * Customer route group. Chrome (AppHeader, ambient background) comes from
 * the root layout; this wrapper adds nothing visual.
 *
 * Auth guards live in the PAGES, not here: a layout can't see the child
 * route's params, so a layout-level redirect would flatten every deep link
 * to `next=/wallet` and lose the card the QR pointed at. Every page in this
 * group must call `auth()` and redirect with its own precise `next` path.
 */
export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
