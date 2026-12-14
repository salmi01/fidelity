import { afterAll, expect, it } from "vitest";
import { demo, localDatabase } from "../../prisma/demo";
import { createMerchant, listMerchants, readMerchant } from "../../src/modules/merchants/service";
import { openDatabase } from "../../src/server/database";

const admin = openDatabase(localDatabase(process.env.SEED_DATABASE_URL, true));
const db = openDatabase(localDatabase(process.env.DATABASE_URL, true));
const [a, b] = demo;
const input = { name: "قهوة", timezone: "Africa/Casablanca" };
afterAll(async () => { await Promise.all([admin.$disconnect(), db.$disconnect()]); });

it("charge deux fois les mêmes données sans doublon", async () => {
  expect(await admin.merchant.count()).toBe(2);
  expect(await admin.membership.count()).toBe(4);
  expect(await admin.program.count({ where: { status: "DRAFT" } })).toBe(2);
});

it("applique les droits SQL même sans filtre Prisma, sans fuite entre transactions", async () => {
  expect(await db.merchant.findMany()).toEqual([]);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('dima.actor', ${a.staff}, true)`;
    expect(await tx.merchant.findMany({ select: { id: true } })).toEqual([{ id: a.id }]);
    expect(await tx.membership.count()).toBe(1);
  });
  expect(await db.merchant.count()).toBe(0);
  await expect(db.pilotAccess.create({ data: { clerkUserId: a.staff, enabled: true } })).rejects.toThrow();
  await expect(db.membership.updateMany({ data: { role: "OWNER" } })).rejects.toThrow();
});

it("distingue propriétaire, employé, commerce étranger et compte sans accès pilote", async () => {
  expect((await readMerchant(db, a.owner, a.id, "OWNER")).role).toBe("OWNER");
  expect((await readMerchant(db, a.staff, a.id)).role).toBe("STAFF");
  await expect(readMerchant(db, a.staff, a.id, "OWNER")).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(readMerchant(db, a.staff, b.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  for (const actor of [a.staff, "user_disabled"]) {
    await expect(createMerchant(db, actor, input)).rejects.toMatchObject({ code: "PILOT_REQUIRED" });
  }
});

it("ignore immédiatement commerce suspendu et adhésion désactivée", async () => {
  const where = { merchantId: a.id, clerkUserId: a.staff };
  try {
    await admin.membership.updateMany({ where, data: { active: false } });
    await expect(readMerchant(db, a.staff, a.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await admin.merchant.update({ where: { id: b.id }, data: { status: "SUSPENDED" } });
    expect((await listMerchants(db, b.owner)).merchants).toHaveLength(0);
  } finally {
    await admin.membership.updateMany({ where, data: { active: true } });
    await admin.merchant.update({ where: { id: b.id }, data: { status: "ACTIVE" } });
  }
});

it("conserve des rôles distincts pour un même compte dans deux commerces", async () => {
  const where = { merchantId: b.id, clerkUserId: a.owner };
  await admin.membership.create({ data: { ...where, role: "STAFF" } });
  try {
    const { merchants } = await listMerchants(db, a.owner);
    expect(merchants).toMatchObject([{ id: a.id, role: "OWNER" }, { id: b.id, role: "STAFF" }]);
    expect((await readMerchant(db, a.owner, a.id, "OWNER")).role).toBe("OWNER");
    await expect(readMerchant(db, a.owner, b.id, "OWNER")).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await listMerchants(db, a.owner, a.id)).merchants).toMatchObject([{ id: b.id }]);
  } finally {
    await admin.membership.updateMany({ where, data: { active: false } });
  }
});

it("crée tout ensemble et arbitre un slug concurrent", async () => {
  const request = { ...input, slug: "test-cafe" };
  const results = await Promise.allSettled([a.owner, "user_testPilot"].map((actor) => createMerchant(db, actor, request)));
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: { code: "SLUG_TAKEN" } });
  const saved = await admin.merchant.findUniqueOrThrow({
    where: { slug: request.slug }, include: { program: true, memberships: true },
  });
  expect(saved.program?.status).toBe("DRAFT");
  expect(saved.memberships).toMatchObject([{ role: "OWNER", active: true }]);
  await expect(admin.program.update({ where: { merchantId: saved.id }, data: { threshold: 1 } })).rejects.toThrow();
  await expect(admin.program.create({ data: { merchantId: saved.id } })).rejects.toThrow();
});

it("annule aussi le commerce et le rôle si le brouillon échoue", async () => {
  await admin.$executeRaw`ALTER TABLE programs ADD CONSTRAINT fail_draft CHECK (false) NOT VALID`;
  const before = await admin.membership.count();
  try {
    await expect(createMerchant(db, b.owner, { ...input, slug: "rollback" })).rejects.toThrow();
    expect(await admin.merchant.count({ where: { slug: "rollback" } })).toBe(0);
    expect(await admin.membership.count()).toBe(before);
  } finally {
    await admin.$executeRaw`ALTER TABLE programs DROP CONSTRAINT fail_draft`;
  }
});
