import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { StampCard } from "@/components/StampCard";

/**
 * /wallet — the customer's cards (DESIGN-SPEC §7a). Cheap by architecture:
 * tile-grade StampCards (dots only, no filters/blends/animation), captions
 * in the vessel register, distinct bright slabs in the near-black room.
 */
export default async function WalletPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login?next=/wallet");

  // Same shape as GET /api/wallet — read via Prisma, not our own API.
  const cards = await db.card.findMany({
    where: { customerId: userId },
    orderBy: { updatedAt: "desc" },
    include: {
      program: {
        select: {
          id: true,
          name: true,
          rewardText: true,
          stampsRequired: true,
          active: true,
          business: {
            select: { id: true, name: true, slug: true, tagline: true, theme: true },
          },
        },
      },
      vouchers: {
        where: { status: "EARNED" },
        orderBy: { earnedAt: "desc" },
        select: { id: true, code: true, rewardText: true, earnedAt: true },
      },
    },
  });

  if (cards.length === 0) {
    return (
      <main className="flex min-h-[calc(100dvh-57px)] flex-col items-center justify-center gap-6 px-6 py-12 text-center">
        <svg width="96" height="96" viewBox="0 0 64 64" aria-hidden="true" className="opacity-90">
          <g transform="rotate(-7 32 32)" fill="none" stroke="#E0402A">
            <circle
              cx="32"
              cy="32"
              r="23"
              strokeWidth="3.2"
              strokeDasharray="26 2 15 1.6 22 2.6 34 2 18 1.8 30 2.2"
            />
            <path d="M38 23.4 A 10.5 10.5 0 1 0 42.4 33.5 L 33.5 33.5" strokeWidth="6" />
          </g>
        </svg>
        <p className="max-w-[32ch] text-[16px] text-[color:var(--muted)]">
          No cards yet. The QR on the counter is the way in.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[960px] px-5 pb-16 pt-8">
      <h1 className="mb-6 text-[20px] font-semibold text-[color:var(--text)]">Your cards</h1>
      <ul className="grid list-none grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const hasReward = card.vouchers.length > 0;
          return (
            <li key={card.id} className="[content-visibility:auto]">
              <Link
                href={`/wallet/${card.id}`}
                className="block rounded-[14px] no-underline"
                aria-label={`${card.program.business.name} — ${card.stampCount} of ${card.program.stampsRequired} stamps`}
              >
                <StampCard
                  businessName={card.program.business.name}
                  rewardText={card.program.rewardText}
                  stampsRequired={card.program.stampsRequired}
                  stampCount={card.stampCount}
                  completedCount={card.completedCount}
                  theme={card.program.business.theme}
                  mode="tile"
                  className="w-full"
                />
                <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                  <span className="truncate text-[13.5px] font-semibold text-[color:var(--text)]">
                    {card.program.business.name}
                  </span>
                  {hasReward ? <span className="badge flex-none">Reward ready</span> : null}
                </div>
                <p className="mt-0.5 truncate px-0.5 text-[11.5px] text-[color:var(--faint)]">
                  {card.stampCount} of {card.program.stampsRequired} · {card.program.rewardText}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
