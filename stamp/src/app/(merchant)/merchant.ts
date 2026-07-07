import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Business, Membership, Program } from "@prisma/client";

/**
 * Merchant context for the (merchant) surfaces. The layout only enforces a
 * session; each /dashboard/* page calls this and decides what to do when the
 * user has no membership (friendly panel or redirect to /onboarding).
 *
 * "The business" = the user's first membership by createdAt; "the program" =
 * that business's first program by createdAt (the MVP exposes one of each).
 */
export interface MerchantContext {
  userId: string;
  membership: Membership;
  business: Business;
  program: Program | null;
}

export async function getMerchantContext(): Promise<MerchantContext | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const membership = await db.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      business: {
        include: {
          programs: { orderBy: { createdAt: "asc" }, take: 1 },
        },
      },
    },
  });
  if (!membership) return null;

  const { business } = membership;
  return {
    userId,
    membership,
    business,
    program: business.programs[0] ?? null,
  };
}
