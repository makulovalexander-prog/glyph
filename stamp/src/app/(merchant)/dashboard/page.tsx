import Link from "next/link";
import { db } from "@/lib/db";
import { getMerchantContext } from "../merchant";

/**
 * /dashboard — stat panels, pure vessel (DESIGN-SPEC §7d). Server component;
 * numbers come straight from Prisma (same queries as /api/business/:id/stats).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

interface DayPoint {
  date: string;
  stamps: number;
}

/** 30-day bar sparkline — inline SVG, vessel colors, no library. */
function Sparkline({ days }: { days: DayPoint[] }) {
  const total = days.reduce((sum, d) => sum + d.stamps, 0);
  const max = Math.max(1, ...days.map((d) => d.stamps));
  const W = 300;
  const H = 64;
  const bw = W / days.length;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Stamps per day over the last 30 days — ${total} in total`}
      style={{ display: "block", width: "100%", height: 64 }}
    >
      {days.map((d, i) => {
        if (d.stamps === 0) return null;
        const h = Math.max(2, (d.stamps / max) * (H - 6));
        return (
          <rect
            key={d.date}
            x={i * bw + 1}
            y={H - 2 - h}
            width={Math.max(1, bw - 2)}
            height={h}
            fill="var(--faint)"
          />
        );
      })}
      <rect x={0} y={H - 1} width={W} height={1} fill="var(--border)" />
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel m-stat">
      <span className="label">{label}</span>
      <span className="m-stat-num">{value.toLocaleString("en-US")}</span>
    </div>
  );
}

export default async function DashboardPage() {
  const ctx = await getMerchantContext();

  if (!ctx) {
    return (
      <section className="m-section">
        <h1 className="m-title">Dashboard</h1>
        <div className="panel panel-stack" style={{ alignItems: "flex-start" }}>
          <p className="m-sub">
            Nothing here yet — you don&rsquo;t have a business set up. It takes about
            five minutes.
          </p>
          <Link href="/onboarding" className="btn btn-primary">
            Set up your card
          </Link>
        </div>
      </section>
    );
  }

  const businessId = ctx.business.id;
  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const monthAgo = new Date(now.getTime() - 30 * DAY_MS);

  const [
    stampsToday,
    stampsWeek,
    activeCardGroups,
    totalCards,
    vouchersOutstanding,
    vouchersRedeemed,
    series,
  ] = await Promise.all([
    db.stamp.count({ where: { businessId, createdAt: { gte: dayStart } } }),
    db.stamp.count({ where: { businessId, createdAt: { gte: weekAgo } } }),
    db.stamp.groupBy({
      by: ["cardId"],
      where: { businessId, createdAt: { gte: monthAgo } },
    }),
    db.card.count({ where: { program: { businessId } } }),
    db.voucher.count({ where: { businessId, status: "EARNED" } }),
    db.voucher.count({ where: { businessId, status: "REDEEMED" } }),
    db.$queryRaw<{ day: Date; count: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS day, count(*) AS count
      FROM "Stamp"
      WHERE "businessId" = ${businessId} AND "createdAt" >= ${monthAgo}
      GROUP BY 1
      ORDER BY 1
    `,
  ]);

  const byDay = new Map(
    series.map((r) => [r.day.toISOString().slice(0, 10), Number(r.count)]),
  );
  const days: DayPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * DAY_MS).toISOString().slice(0, 10);
    days.push({ date, stamps: byDay.get(date) ?? 0 });
  }

  return (
    <section className="m-section">
      <header>
        <p className="label">Dashboard</p>
        <h1 className="m-title">{ctx.business.name}</h1>
      </header>

      <div className="m-stats">
        <Stat label="Stamps today" value={stampsToday} />
        <Stat label="Stamps this week" value={stampsWeek} />
        <Stat label="Active cards · 30 days" value={activeCardGroups.length} />
        <Stat label="Total cards" value={totalCards} />
        <Stat label="Rewards waiting" value={vouchersOutstanding} />
        <Stat label="Rewards redeemed" value={vouchersRedeemed} />
      </div>

      <div className="panel panel-stack">
        <span className="label">Stamps · last 30 days</span>
        <Sparkline days={days} />
      </div>

      <div className="panel m-cta">
        <div>
          <h2 className="m-h2">The counter QR</h2>
          <p className="m-sub">
            Print it and put it by the till — it&rsquo;s how customers get their card.
          </p>
        </div>
        <Link href="/dashboard/settings#print" className="btn btn-ghost">
          Print the counter QR
        </Link>
      </div>
    </section>
  );
}
