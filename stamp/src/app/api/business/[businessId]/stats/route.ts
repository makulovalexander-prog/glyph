import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, requireMembership, requireUser } from "@/lib/api";

/**
 * GET /api/business/:id/stats — the dashboard numbers.
 * All queries hit the (businessId, ...) indexes on the denormalized event log.
 * At read-replica scale these move off the primary unchanged.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const { businessId } = await params;
    const user = await requireUser();
    await requireMembership(user.id, businessId);

    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      stampsToday,
      stampsWeek,
      activeCardGroups,
      totalCards,
      vouchersOutstanding,
      vouchersRedeemed,
      series,
    ] = await Promise.all([
      db.stamp.count({ where: { businessId, createdAt: { gte: dayStart } } }),
      db.stamp.count({ where: { businessId, createdAt: { gte: weekAgo } } }),
      db.stamp.groupBy({
        by: ["cardId"],
        where: { businessId, createdAt: { gte: monthAgo } },
      }),
      db.card.count({ where: { program: { businessId } } }),
      db.voucher.count({ where: { businessId, status: "EARNED" } }),
      db.voucher.count({ where: { businessId, status: "REDEEMED" } }),
      db.$queryRaw<{ day: Date; count: bigint }[]>`
        SELECT date_trunc('day', "createdAt") AS day, count(*) AS count
        FROM "Stamp"
        WHERE "businessId" = ${businessId} AND "createdAt" >= ${monthAgo}
        GROUP BY 1
        ORDER BY 1
      `,
    ]);

    return NextResponse.json({
      stampsToday,
      stampsWeek,
      activeCards: activeCardGroups.length,
      totalCards,
      vouchersOutstanding,
      vouchersRedeemed,
      series: series.map((r) => ({
        date: r.day.toISOString().slice(0, 10),
        stamps: Number(r.count),
      })),
    });
  } catch (e) {
    return apiError(e);
  }
}
