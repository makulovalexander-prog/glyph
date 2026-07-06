import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiError, requireUser } from "@/lib/api";
import { mintStampToken } from "@/lib/stamp-token";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/cards/:id/stamp-token — mint the rotating QR payload.
 * Only the card's owner can mint; tokens live 60s and die forever once used
 * (Stamp.tokenNonce UNIQUE).
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ cardId: string }> },
) {
  try {
    const { cardId } = await params;
    const user = await requireUser();

    const limited = rateLimit(`mint:${user.id}:${cardId}`, 10, 60 * 1000);
    if (!limited.ok) {
      throw new ApiError(429, "RATE_LIMITED", "Slow down — refresh in a moment");
    }

    const card = await db.card.findUnique({
      where: { id: cardId },
      include: { program: { select: { active: true } } },
    });
    if (!card || card.customerId !== user.id) {
      // Same response for "missing" and "not yours" — don't leak card ids.
      throw new ApiError(404, "NOT_FOUND", "No such card");
    }
    if (!card.program.active) {
      throw new ApiError(409, "PROGRAM_INACTIVE", "This stamp card is paused");
    }

    const { token, expiresAt } = mintStampToken(card.id);
    return NextResponse.json({ token, expiresAt: expiresAt.toISOString() });
  } catch (e) {
    return apiError(e);
  }
}
