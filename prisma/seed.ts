import { config } from "dotenv";
import { openDatabase } from "../src/server/database";
import { clerkId } from "../src/modules/merchants/input";
import { demo, localDatabase } from "./demo";

config({ path: ".env.operator", quiet: true });
const db = openDatabase(localDatabase(process.env.SEED_DATABASE_URL));
try {
  await db.$transaction(async (tx) => {
    for (const [index, { id, name, slug, owner, staff }] of demo.entries()) {
      const key = index === 0 ? "A" : "B";
      const ownerId = clerkId.parse(process.env["DEMO_OWNER_" + key] ?? owner);
      const staffId = clerkId.parse(process.env["DEMO_STAFF_" + key] ?? staff);
      if (ownerId === staffId) throw new Error("Deux comptes distincts sont nécessaires par commerce");
      await tx.merchant.upsert({
        where: { id }, update: {}, create: { id, name, slug, timezone: "Africa/Casablanca" },
      });
      await tx.program.upsert({ where: { merchantId: id }, update: {}, create: { merchantId: id } });
      for (const [clerkUserId, role] of [[ownerId, "OWNER"], [staffId, "STAFF"]] as const) {
        await tx.membership.upsert({
          where: { merchantId_clerkUserId: { merchantId: id, clerkUserId } },
          update: {}, create: { merchantId: id, clerkUserId, role },
        });
      }
      await tx.pilotAccess.upsert({
        where: { clerkUserId: ownerId }, update: {}, create: { clerkUserId: ownerId, enabled: true },
      });
    }
  });
  console.log("Deux commerces de démonstration sont prêts.");
} finally {
  await db.$disconnect();
}
