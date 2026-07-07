import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiError, requireUser } from "@/lib/api";

/**
 * POST /api/join/:slug — the counter-QR target. Idempotent: joining twice
 * returns the same card (Card @@unique(programId, customerId) backstops any
 * race via upsert).
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const user = await requireUser();

    const business = await db.business.findUnique({
      where: { slug },
      include: {
        programs: {
          where: { active: true },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    });
    const program = business?.programs[0];
    if (!business || !program) {
      throw new ApiError(404, "NOT_FOUND", "This stamp card isn't available right now");
    }

    const card = await db.card.upsert({
      where: {
        programId_customerId: { programId: program.id, customerId: user.id },
      },
      create: { programId: program.id, customerId: user.id },
      update: {},
    });

    return NextResponse.json({
      card,
      business: { id: business.id, name: business.name, slug: business.slug },
      program: {
        id: program.id,
        name: program.name,
        rewardText: program.rewardText,
        stampsRequired: program.stampsRequired,
      },
    });
  } catch (e) {
    return apiError(e);
  }
}
