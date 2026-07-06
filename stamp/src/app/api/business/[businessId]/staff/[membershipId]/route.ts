import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiError, requireMembership, requireUser } from "@/lib/api";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ businessId: string; membershipId: string }> },
) {
  try {
    const { businessId, membershipId } = await params;
    const user = await requireUser();
    await requireMembership(user.id, businessId, "OWNER");

    const membership = await db.membership.findUnique({ where: { id: membershipId } });
    if (!membership || membership.businessId !== businessId) {
      throw new ApiError(404, "NOT_FOUND", "No such team member");
    }
    if (membership.role === "OWNER") {
      throw new ApiError(400, "CANNOT_REMOVE_OWNER", "Owners can't be removed");
    }
    await db.membership.delete({ where: { id: membershipId } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
