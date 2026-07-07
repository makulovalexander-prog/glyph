import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, requireUser } from "@/lib/api";

/** GET /api/wallet — the customer's cards + unredeemed rewards. */
export async function GET() {
  try {
    const user = await requireUser();
    const cards = await db.card.findMany({
      where: { customerId: user.id },
      orderBy: { updatedAt: "desc" },
      include: {
        program: {
          select: {
            id: true,
            name: true,
            rewardText: true,
            stampsRequired: true,
            active: true,
            business: { select: { id: true, name: true, slug: true, tagline: true, theme: true } },
          },
        },
        vouchers: {
          where: { status: "EARNED" },
          orderBy: { earnedAt: "desc" },
          select: { id: true, code: true, rewardText: true, earnedAt: true },
        },
      },
    });
    return NextResponse.json({ cards });
  } catch (e) {
    return apiError(e);
  }
}
