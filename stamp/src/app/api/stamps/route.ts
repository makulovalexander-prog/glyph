import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  ApiError,
  apiError,
  isUniqueViolation,
  readJson,
  requireMembership,
  requireUser,
} from "@/lib/api";
import { verifyStampToken } from "@/lib/stamp-token";
import { submitStampSchema } from "@/lib/validation";
import { generateVoucherCode } from "@/lib/vouchers";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/stamps — THE hot path. Staff phone scanned a customer QR.
 *
 * Order of checks (see ARCHITECTURE.md §3):
 *   HMAC signature → expiry → staff membership → program active →
 *   transaction [ insert Stamp (nonce UNIQUE = replay guard) →
 *                 daily cap → increment → complete? voucher + reset ]
 *
 * Failures inside the transaction roll back the nonce insert, which is
 * correct: a token is only "consumed" if a stamp actually landed.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const limited = rateLimit(`stamp:${user.id}`, 30, 60 * 1000);
    if (!limited.ok) {
      throw new ApiError(429, "RATE_LIMITED", "Scanning too fast — give it a moment");
    }

    const { token } = await readJson(req, submitStampSchema);
    const payload = verifyStampToken(token);

    const card = await db.card.findUnique({
      where: { id: payload.cardId },
      include: { program: true },
    });
    if (!card) throw new ApiError(404, "CARD_NOT_FOUND", "Card no longer exists");

    await requireMembership(user.id, card.program.businessId);

    if (!card.program.active) {
      throw new ApiError(409, "PROGRAM_INACTIVE", "This program is paused");
    }

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);

    const result = await db.$transaction(async (tx) => {
      try {
        await tx.stamp.create({
          data: {
            cardId: card.id,
            programId: card.programId,
            businessId: card.program.businessId,
            customerId: card.customerId,
            stampedById: user.id,
            source: "SCAN",
            tokenNonce: payload.nonce,
          },
        });
      } catch (e) {
        if (isUniqueViolation(e)) {
          throw new ApiError(409, "TOKEN_USED", "That code was already stamped");
        }
        throw e;
      }

      const todayCount = await tx.stamp.count({
        where: { cardId: card.id, createdAt: { gte: dayStart } },
      });
      if (todayCount > card.program.dailyStampLimit) {
        throw new ApiError(
          429,
          "DAILY_LIMIT",
          `Daily limit reached (${card.program.dailyStampLimit}/day on this card)`,
        );
      }

      const updated = await tx.card.update({
        where: { id: card.id },
        data: { stampCount: { increment: 1 } },
      });

      if (updated.stampCount >= card.program.stampsRequired) {
        // Completed: reset the card, log the lifetime completion, issue the
        // reward. Voucher code collisions retry against the UNIQUE constraint.
        const completed = await tx.card.update({
          where: { id: card.id },
          data: { stampCount: 0, completedCount: { increment: 1 } },
        });
        let voucher = null;
        for (let attempt = 0; attempt < 3 && !voucher; attempt++) {
          try {
            voucher = await tx.voucher.create({
              data: {
                code: generateVoucherCode(),
                cardId: card.id,
                programId: card.programId,
                businessId: card.program.businessId,
                customerId: card.customerId,
                rewardText: card.program.rewardText,
              },
            });
          } catch (e) {
            if (!isUniqueViolation(e) || attempt === 2) throw e;
          }
        }
        return { result: "COMPLETED" as const, card: completed, voucher };
      }

      return { result: "STAMPED" as const, card: updated, voucher: null };
    });

    return NextResponse.json({
      result: result.result,
      card: {
        id: result.card.id,
        stampCount: result.card.stampCount,
        stampsRequired: card.program.stampsRequired,
        completedCount: result.card.completedCount,
      },
      program: {
        name: card.program.name,
        rewardText: card.program.rewardText,
      },
      voucher: result.voucher
        ? { code: result.voucher.code, rewardText: result.voucher.rewardText }
        : null,
    });
  } catch (e) {
    return apiError(e);
  }
}
