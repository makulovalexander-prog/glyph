import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ApiError, apiError, readJson, requireMembership, requireUser } from "@/lib/api";
import { updateProgramSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ programId: string }> },
) {
  try {
    const { programId } = await params;
    const user = await requireUser();

    const program = await db.program.findUnique({ where: { id: programId } });
    if (!program) throw new ApiError(404, "NOT_FOUND", "No such program");
    await requireMembership(user.id, program.businessId, "OWNER");

    const input = await readJson(req, updateProgramSchema);
    const updated = await db.program.update({
      where: { id: programId },
      data: input,
    });
    return NextResponse.json({ program: updated });
  } catch (e) {
    return apiError(e);
  }
}
