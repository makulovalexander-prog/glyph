import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiError, requireUser } from "@/lib/api";

/**
 * GET /api/cards/:id — lightweight card state for the focused-card view.
 * The wallet polls this while the stamp QR is on screen so the customer
 * watches the stamp land in real time (the minting moment). One indexed
 * point read + the EARNED vouchers; cheap enough to poll every few seconds.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ cardId: string }> },
) {
  try {
    const { cardId } = await params;
    const user = await requireUser();

    const card = await db.card.findUnique({
      where: { id: cardId },
      include: {
        program: {
          select: {
            id: true,
            name: true,
            rewardText: true,
            stampsRequired: true,
            active: true,
            business: {
              select: { id: true, name: true, slug: true, tagline: true, theme: true },
            },
          },
        },
        vouchers: {
          where: { status: "EARNED" },
          orderBy: { earnedAt: "desc" },
          select: { id: true, code: true, rewardText: true, earnedAt: true },
        },
      },
    });
    if (!card || card.customerId !== user.id) {
      // Same response for "missing" and "not yours" — don't leak card ids.
      throw new ApiError(404, "NOT_FOUND", "No such card");
    }

    return NextResponse.json({
      card: {
        id: card.id,
        stampCount: card.stampCount,
        completedCount: card.completedCount,
        updatedAt: card.updatedAt.toISOString(),
      },
      program: card.program,
      vouchers: card.vouchers,
    });
  } catch (e) {
    return apiError(e);
  }
}
