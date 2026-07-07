import Link from "next/link";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logout } from "@/lib/auth-actions";

/**
 * Global header — quiet vessel chrome on every page.
 * Server component: session from auth(), merchant-ness from a Membership
 * row (customers are not members and never see the Dashboard link).
 */
export default async function AppHeader() {
  const session = await auth();
  const userId = session?.user?.id;

  const isMember = userId
    ? (await db.membership.count({ where: { userId } })) > 0
    : false;

  return (
    <header className="app-header">
      <Link href="/" className="wordmark">
        Glyph
      </Link>
      <nav aria-label="Main">
        {userId ? (
          <>
            <Link href="/wallet">Wallet</Link>
            {isMember ? <Link href="/dashboard">Dashboard</Link> : null}
            <form action={logout}>
              <button type="submit" className="nav-action">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <Link href="/login">Sign in</Link>
        )}
      </nav>
    </header>
  );
}
