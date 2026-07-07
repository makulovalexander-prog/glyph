import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  ApiError,
  apiError,
  readJson,
  requireMembership,
  requireUser,
} from "@/lib/api";
import { redeemVoucherSchema } from "@/lib/validation";
import { normalizeVoucherCode } from "@/lib/vouchers";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/vouchers/redeem — staff redeems a reward at the till.
 * The status flip is a conditional UPDATE (updateMany WHERE status=EARNED),
 * so two racing redemptions can't both succeed.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const limited = rateLimit(`redeem:${user.id}`, 20, 60 * 1000);
    if (!limited.ok) {
      throw new ApiError(429, "RATE_LIMITED", "Too many attempts — give it a moment");
    }

    const input = await readJson(req, redeemVoucherSchema);
    const code = normalizeVoucherCode(input.code);

    const voucher = await db.voucher.findUnique({
      where: { code },
      include: { business: { select: { id: true, name: true } } },
    });
    if (!voucher) throw new ApiError(404, "NOT_FOUND", "No reward with that code");

    await requireMembership(user.id, voucher.businessId);

    const flipped = await db.voucher.updateMany({
      where: { id: voucher.id, status: "EARNED" },
      data: { status: "REDEEMED", redeemedAt: new Date(), redeemedById: user.id },
    });
    if (flipped.count === 0) {
      throw new ApiError(
        409,
        "ALREADY_REDEEMED",
        voucher.status === "VOID" ? "This reward was voided" : "Already redeemed",
      );
    }

    return NextResponse.json({
      voucher: {
        id: voucher.id,
        code: voucher.code,
        rewardText: voucher.rewardText,
        business: voucher.business.name,
        redeemedAt: new Date().toISOString(),
      },
    });
  } catch (e) {
    return apiError(e);
  }
}
