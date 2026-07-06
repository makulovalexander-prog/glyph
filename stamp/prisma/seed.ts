import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";

/**
 * Demo data: one café, one owner, one staff member, three customers with
 * cards in the states that matter (fresh, mid, one-away), an earned voucher,
 * and a month of stamp history so the dashboard chart has a shape.
 *
 * Idempotent: keyed on fixed emails + the `fermata` slug, safe to re-run.
 */

const db = new PrismaClient();

function daysAgo(days: number, hour = 12): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d;
}

function seedNonce(): string {
  return `seed-${randomBytes(12).toString("hex")}`;
}

async function upsertUser(email: string, name: string) {
  return db.user.upsert({
    where: { email },
    create: { email, name, emailVerified: new Date() },
    update: { name },
  });
}

async function main() {
  const owner = await upsertUser("owner@fermata.test", "Mara Winter");
  const staff = await upsertUser("staff@fermata.test", "Jon Baptiste");
  const cRes = await upsertUser("resi@student.test", "Resi Adler");
  const cNoah = await upsertUser("noah@student.test", "Noah Brandt");
  const cLena = await upsertUser("lena@student.test", "Lena Okafor");

  const business = await db.business.upsert({
    where: { slug: "fermata" },
    create: {
      name: "Café Fermata",
      slug: "fermata",
      tagline: "Espresso bar by the university",
    },
    update: {},
  });

  await db.membership.upsert({
    where: { userId_businessId: { userId: owner.id, businessId: business.id } },
    create: { userId: owner.id, businessId: business.id, role: "OWNER" },
    update: { role: "OWNER" },
  });
  await db.membership.upsert({
    where: { userId_businessId: { userId: staff.id, businessId: business.id } },
    create: { userId: staff.id, businessId: business.id, role: "STAFF" },
    update: {},
  });

  let program = await db.program.findFirst({
    where: { businessId: business.id },
    orderBy: { createdAt: "asc" },
  });
  if (!program) {
    program = await db.program.create({
      data: {
        businessId: business.id,
        name: "Coffee card",
        rewardText: "Any drink on the house",
        stampsRequired: 9,
        dailyStampLimit: 2,
      },
    });
  }

  // Card states: Resi is one stamp away (the tension state), Noah is mid-card
  // on his second run, Lena just joined. History spreads over ~30 days so the
  // dashboard series has a believable shape.
  const cardSpecs = [
    { customer: cRes, stampCount: 8, completedCount: 1, history: 26 },
    { customer: cNoah, stampCount: 4, completedCount: 2, history: 30 },
    { customer: cLena, stampCount: 0, completedCount: 0, history: 0 },
  ];

  for (const spec of cardSpecs) {
    const card = await db.card.upsert({
      where: {
        programId_customerId: {
          programId: program.id,
          customerId: spec.customer.id,
        },
      },
      create: {
        programId: program.id,
        customerId: spec.customer.id,
        stampCount: spec.stampCount,
        completedCount: spec.completedCount,
      },
      update: {
        stampCount: spec.stampCount,
        completedCount: spec.completedCount,
      },
    });

    const existing = await db.stamp.count({ where: { cardId: card.id } });
    for (let i = existing; i < spec.history; i++) {
      await db.stamp.create({
        data: {
          cardId: card.id,
          programId: program.id,
          businessId: business.id,
          customerId: spec.customer.id,
          stampedById: i % 3 === 0 ? owner.id : staff.id,
          source: "SCAN",
          tokenNonce: seedNonce(),
          // Cluster around weekday breaks; thin weekends.
          createdAt: daysAgo(Math.floor((i / spec.history) * 29), 9 + (i % 3) * 3),
        },
      });
    }
  }

  // Resi's completed first card earned a voucher she hasn't cashed in yet —
  // the wallet shows an outstanding reward, the dashboard counts it.
  const resiCard = await db.card.findUniqueOrThrow({
    where: {
      programId_customerId: { programId: program.id, customerId: cRes.id },
    },
  });
  const hasVoucher = await db.voucher.findFirst({
    where: { customerId: cRes.id, businessId: business.id },
  });
  if (!hasVoucher) {
    await db.voucher.create({
      data: {
        code: "DEMOFERM",
        cardId: resiCard.id,
        programId: program.id,
        businessId: business.id,
        customerId: cRes.id,
        rewardText: program.rewardText,
        earnedAt: daysAgo(3),
      },
    });
  }

  console.log(`Seeded: ${business.name} (/join/${business.slug})`);
  console.log("  owner  owner@fermata.test");
  console.log("  staff  staff@fermata.test");
  console.log("  customers  resi@student.test (8/9 + voucher DEMO-FERM), noah@student.test (4/9), lena@student.test (0/9)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
