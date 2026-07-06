import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type output } from "zod";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { StampTokenError } from "@/lib/stamp-token";
import type { MembershipRole } from "@prisma/client";

/**
 * Route-handler plumbing: one error vocabulary for every endpoint.
 * Success: NextResponse.json(data). Failure: { error: { code, message } }.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export function apiError(e: unknown): NextResponse {
  if (e instanceof ApiError) {
    return NextResponse.json(
      { error: { code: e.code, message: e.message } },
      { status: e.status },
    );
  }
  if (e instanceof StampTokenError) {
    return NextResponse.json(
      { error: { code: `TOKEN_${e.code}`, message: e.message } },
      { status: e.code === "EXPIRED" ? 410 : 400 },
    );
  }
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION",
          message: first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid input",
        },
      },
      { status: 400 },
    );
  }
  console.error("[api] unhandled error:", e);
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "Something went wrong" } },
    { status: 500 },
  );
}

export function isUniqueViolation(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
  );
}

/** 401 unless signed in. Returns { id, email }. */
export async function requireUser(): Promise<{ id: string; email: string | null }> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) throw new ApiError(401, "UNAUTHENTICATED", "Sign in required");
  return { id: user.id, email: user.email ?? null };
}

/** 403 unless the user has a membership (optionally OWNER) in the business. */
export async function requireMembership(
  userId: string,
  businessId: string,
  role?: Extract<MembershipRole, "OWNER">,
) {
  const membership = await db.membership.findUnique({
    where: { userId_businessId: { userId, businessId } },
  });
  if (!membership || (role && membership.role !== role)) {
    throw new ApiError(403, "FORBIDDEN", "You don't have access to this business");
  }
  return membership;
}

/** Parse + validate a JSON body; 400 with a useful message otherwise. */
export async function readJson<S extends ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<output<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "VALIDATION", "Body must be JSON");
  }
  return schema.parse(body);
}
