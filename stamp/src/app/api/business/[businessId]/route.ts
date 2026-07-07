import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, readJson, requireMembership, requireUser } from "@/lib/api";
import { updateBusinessSchema } from "@/lib/validation";
import { Prisma } from "@prisma/client";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const { businessId } = await params;
    const user = await requireUser();
    await requireMembership(user.id, businessId, "OWNER");

    const input = await readJson(req, updateBusinessSchema);
    const business = await db.business.update({
      where: { id: businessId },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.tagline !== undefined && { tagline: input.tagline }),
        ...(input.theme !== undefined && {
          theme: input.theme as Prisma.InputJsonValue,
        }),
      },
    });
    return NextResponse.json({ business });
  } catch (e) {
    return apiError(e);
  }
}
