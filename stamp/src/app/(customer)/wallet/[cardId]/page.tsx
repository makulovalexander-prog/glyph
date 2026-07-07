import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import CardClient from "./CardClient";

/**
 * /wallet/[cardId] — THE customer surface (DESIGN-SPEC §7b). The only route
 * where the focused card mounts. Server loads the owner-checked snapshot;
 * CardClient runs the rotating QR + the 3s live poll that makes stamps land.
 */
export default async function CardPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/login?next=/wallet/${cardId}`);

  const card = await db.card.findUnique({
    where: { id: cardId },
    include: {
      program: {
        select: {
          id: true,
          name: true,
          rewardText: true,
          stampsRequired: true,
          active: true,
          business: { select: { id: true, name: true, theme: true } },
        },
      },
      vouchers: {
        where: { status: "EARNED" },
        orderBy: { earnedAt: "desc" },
        select: { id: true, code: true, rewardText: true },
      },
    },
  });
  // Same 404 for "missing" and "not yours" — don't leak card ids.
  if (!card || card.customerId !== userId) notFound();

  return (
    <main className="mx-auto flex w-full max-w-[420px] flex-col px-5 pb-16 pt-6">
      <CardClient
        cardId={card.id}
        businessName={card.program.business.name}
        rewardText={card.program.rewardText}
        stampsRequired={card.program.stampsRequired}
        theme={card.program.business.theme}
        initialStampCount={card.stampCount}
        initialCompletedCount={card.completedCount}
        initialVouchers={card.vouchers}
      />
    </main>
  );
}
