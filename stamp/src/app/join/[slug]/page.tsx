import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { StampCard } from "@/components/StampCard";
import JoinClient from "./JoinClient";

/**
 * /join/[slug] — the counter-QR target. This page renders on a queue phone,
 * so it stays cheap: tile-grade card preview (no filters, no animation),
 * one Prisma read, one CTA (DESIGN-SPEC §7c).
 */
export default async function JoinPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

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
  if (!business || !program) notFound();

  // Signed in and already holding this card? Straight to it.
  const session = await auth();
  const userId = session?.user?.id;
  const existingCard = userId
    ? await db.card.findUnique({
        where: {
          programId_customerId: { programId: program.id, customerId: userId },
        },
        select: { id: true, stampCount: true, completedCount: true },
      })
    : null;

  return (
    <main className="mx-auto flex w-full max-w-[420px] flex-col items-center gap-7 px-5 pb-16 pt-12">
      <div className="w-full max-w-[360px]">
        <StampCard
          businessName={business.name}
          rewardText={program.rewardText}
          stampsRequired={program.stampsRequired}
          stampCount={existingCard?.stampCount ?? 0}
          completedCount={existingCard?.completedCount ?? 0}
          theme={business.theme}
          mode="tile"
          className="w-full"
        />
      </div>

      <div className="flex flex-col items-center gap-1.5 text-center">
        {business.tagline ? (
          <p className="text-[15px] text-[color:var(--muted)]">{business.tagline}</p>
        ) : null}
        <p className="text-[15px] text-[color:var(--muted)]">
          Collect {program.stampsRequired} stamps · {program.rewardText}
        </p>
      </div>

      <div className="flex w-full flex-col items-center gap-3">
        {existingCard ? (
          <Link href={`/wallet/${existingCard.id}`} className="btn btn-primary w-full max-w-[280px]">
            Open your card
          </Link>
        ) : userId ? (
          <JoinClient slug={slug} />
        ) : (
          <>
            <Link
              href={`/login?next=/join/${slug}`}
              className="btn btn-primary w-full max-w-[280px]"
            >
              Get your card
            </Link>
            <p className="text-[13px] text-[color:var(--faint)]">
              No app. No password. Just your email.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
