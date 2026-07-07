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
import { addStaffSchema } from "@/lib/validation";

/**
 * POST /api/business/:id/staff — add staff by email. Upserts the user row so
 * the membership exists before their first sign-in; the magic link later
 * lands on the same (email-unique) user.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const { businessId } = await params;
    const user = await requireUser();
    await requireMembership(user.id, businessId, "OWNER");

    const { email } = await readJson(req, addStaffSchema);
    const target = await db.user.upsert({
      where: { email },
      create: { email },
      update: {},
    });

    try {
      const membership = await db.membership.create({
        data: { userId: target.id, businessId, role: "STAFF" },
        include: { user: { select: { id: true, email: true, name: true } } },
      });
      return NextResponse.json({ membership }, { status: 201 });
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ApiError(409, "ALREADY_STAFF", "That person is already on the team");
      }
      throw e;
    }
  } catch (e) {
    return apiError(e);
  }
}
