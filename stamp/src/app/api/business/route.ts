import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, isUniqueViolation, readJson, requireUser } from "@/lib/api";
import { createBusinessSchema, slugify } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { ApiError } from "@/lib/api";

/**
 * POST /api/business — onboarding: business + default program + OWNER
 * membership in one transaction. Slug collisions retry with a suffix
 * (platform-proven pattern).
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const limited = rateLimit(`business-create:${user.id}`, 3, 60 * 60 * 1000);
    if (!limited.ok) {
      throw new ApiError(429, "RATE_LIMITED", "Too many businesses created — try later");
    }

    const input = await readJson(req, createBusinessSchema);
    const baseSlug = input.slug ?? slugify(input.name);

    for (let attempt = 0; attempt < 4; attempt++) {
      const slug =
        attempt === 0
          ? baseSlug
          : `${baseSlug.slice(0, 34)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        const result = await db.$transaction(async (tx) => {
          const business = await tx.business.create({
            data: { name: input.name, slug, tagline: input.tagline },
          });
          await tx.membership.create({
            data: { userId: user.id, businessId: business.id, role: "OWNER" },
          });
          const program = await tx.program.create({
            data: {
              businessId: business.id,
              name: input.programName,
              rewardText: input.rewardText,
              stampsRequired: input.stampsRequired,
              dailyStampLimit: input.dailyStampLimit,
            },
          });
          return { business, program };
        });
        return NextResponse.json(result, { status: 201 });
      } catch (e) {
        if (isUniqueViolation(e)) continue;
        throw e;
      }
    }
    throw new ApiError(409, "SLUG_TAKEN", "That name is taken — pick another");
  } catch (e) {
    return apiError(e);
  }
}
