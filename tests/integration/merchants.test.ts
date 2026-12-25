import { appleIntegration } from "./apple";
import { afterAll, expect, it } from "vitest";
import { demo, localDatabase } from "../../prisma/demo";
import { asActor, createMerchant, listMerchants, readMerchant } from "../../src/modules/merchants/service";
import { openDatabase } from "../../src/server/database";
import { changeProgram, readProgram } from "../../src/modules/programs/service";
import { issueCard, offer, recoverCard, webCard } from "../../src/modules/cards/service";
import { digest } from "../../src/modules/cards/crypto";
import { operate, scan } from "../../src/modules/loyalty/service";
import { blockCard, createInvitation, readTeam, revoke, useInvitation } from "../../src/modules/merchants/team";
import { report, activity } from "../../src/modules/merchants/report";
import { claim, deliver, saveCard, synchronize } from "../../src/modules/wallet/service";
import { FakeWallet } from "./fake-wallet";
import { claimDesign, deliverDesign, synchronizeTarget } from "../../src/modules/wallet/service";
import { defaults, modelFields } from "../../src/modules/programs/presentation";
import { readFileSync } from "node:fs";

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

it("isole les programmes, fige les règles et protège les accès anonymes", async () => {
  const fields = { title: "كارط", threshold: 10, color: "#7840dd", rewardLabel: "قهوة" };
  const first = await createMerchant(db, a.owner, input);
  const second = await createMerchant(db, b.owner, input);
  const edit = { kind: "edit", fields: { ...fields, revision: 0 } } as const;
  await expect(changeProgram(db, a.staff, a.id, edit)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(readProgram(db, b.owner, first.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(issueCard(db, first.slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(await offer(db, first.slug)).toBeUndefined();
  await changeProgram(db, a.owner, first.id, edit);
  await expect(changeProgram(db, a.owner, first.id, { kind: "activate", fields: { ...fields, revision: 1, threshold: 4 } }))
    .rejects.toMatchObject({ code: "PROGRAM_CHANGED" });
  const activations = await Promise.allSettled([1, 2].map(() =>
    changeProgram(db, a.owner, first.id, { kind: "activate", fields: { ...fields, revision: 1 } })));
  expect(activations.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  await expect(changeProgram(db, a.owner, first.id, { kind: "edit", fields: { ...fields, revision: 2 } })).rejects.toMatchObject({ code: "PROGRAM_LOCKED" });
  await expect(admin.program.update({ where: { merchantId: first.id }, data: { threshold: 9 } })).rejects.toThrow();
  const active = await offer(db, first.slug);
  expect(active).toMatchObject(fields);
  expect(await admin.card.count()).toBe(0);
  const issued = await issueCard(db, first.slug);
  const key = "a".repeat(64);
  const read = (session: string) => webCard(db, issued.cardId, session, key);
  const card = await read(issued.session);
  expect(card).toMatchObject({ balance: 0, remaining: 10, rewardsAvailable: 0 });
  expect(card.qr).not.toContain(issued.recovery);
  await expect(db.card.findMany()).rejects.toThrow();
  const found = await admin.card.findUniqueOrThrow({ where: { id: issued.cardId } });
  expect(found.recoveryHash).toBe(digest(issued.recovery));
  await expect(admin.card.update({ where: { id: issued.cardId }, data: { merchantId: second.id } })).rejects.toThrow();
  await expect(admin.cardSession.create({ data: { merchantId: second.id, cardId: issued.cardId,
    sessionHash: "c".repeat(64), expiresAt: new Date() } })).rejects.toThrow();
  await expect(read(issued.recovery)).rejects.toMatchObject({ code: "SESSION_INVALID" });
  await expect(recoverCard(db, issued.session)).rejects.toMatchObject({ code: "RECOVERY_INVALID" });
  const other = await recoverCard(db, issued.recovery);
  expect(other.session).not.toBe(issued.session);
  expect(await read(other.session)).toEqual(card);
  await admin.cardSession.update({ where: { sessionHash: digest(other.session) }, data: { revokedAt: new Date() } });
  await expect(read(other.session)).rejects.toMatchObject({ code: "SESSION_INVALID" });
  await admin.cardSession.update({ where: { sessionHash: digest(issued.session) }, data: { expiresAt: new Date(0) } });
  await expect(read(issued.session)).rejects.toMatchObject({ code: "SESSION_INVALID" });
  await admin.card.update({ where: { id: issued.cardId }, data: { status: "BLOCKED" } });
  await expect(recoverCard(db, issued.recovery)).rejects.toMatchObject({ code: "RECOVERY_INVALID" });
}, 20000);

it("sérialise les passages, cadeaux et corrections sans franchir les limites du commerce", async () => {
  const shop = await createMerchant(db, a.owner, input);
  const fields = { title: "كارط", threshold: 10, color: "#7840dd", rewardLabel: "قهوة" };
  await changeProgram(db, a.owner, shop.id, { kind: "edit", fields: { ...fields, revision: 0 } });
  await changeProgram(db, a.owner, shop.id, { kind: "activate", fields: { ...fields, revision: 1 } });
  await admin.membership.createMany({ data: [a.staff, "user_staffTwo"].map(clerkUserId =>
    ({ merchantId: shop.id, clerkUserId, role: "STAFF" as const })) });
  const issued = await issueCard(db, shop.slug);
  const cardId = issued.cardId;
  const secret = "a".repeat(64);
  const { lookupCode, qr } = await webCard(db, cardId, issued.session, secret);
  const read = () => scan(db, a.staff, shop.id, { lookupCode }, []);
  expect(await scan(db, a.staff, shop.id, { qr }, [secret])).toMatchObject({ cardId, balance: 0 });
  await expect(scan(db, a.staff, shop.id, { qr: qr + "x" }, [secret])).rejects.toThrow("NOT_FOUND");
  await expect(scan(db, b.owner, shop.id, { lookupCode }, [])).rejects.toThrow("NOT_FOUND");
  const earn = (expectedVersion: number, key = crypto.randomUUID(), target = cardId) =>
    operate(db, a.staff, shop.id, key, { kind: "EARN", cardId: target, expectedVersion, confirmRecent: true });
  const key = crypto.randomUUID();
  await admin.$executeRaw`ALTER TABLE cards ADD CONSTRAINT fail_projection CHECK (version=0) NOT VALID`;
  try {
    await expect(earn(0, key)).rejects.toThrow();
    expect(await admin.operation.count({ where: { cardId } })).toBe(0);
    expect(await read()).toMatchObject({ balance: 0, version: 0 });
  } finally {
    await admin.$executeRaw`ALTER TABLE cards DROP CONSTRAINT fail_projection`;
  }
  const [one, twin] = await Promise.all([earn(0, key), earn(0, key)]);
  expect(one.operationId).toBe(twin.operationId);
  expect(one.current.history).toEqual([]);
  await expect(operate(db, a.staff, shop.id, key, { kind: "REDEEM", cardId, expectedVersion: 0 }))
    .rejects.toThrow("KEY_REUSED");
  await expect(operate(db, a.owner, shop.id, crypto.randomUUID(), { kind: "EARN", cardId, expectedVersion: 1 }))
    .rejects.toThrow("RECENT_EARN");
  for (let i = 1; i < 10; i++) await earn(i);
  expect(await earn(0, key)).toMatchObject({ balanceAfter: 1, current: { balance: 10 } });
  const gifts = await Promise.allSettled([a.staff, "user_staffTwo"].map(actor =>
    operate(db, actor, shop.id, crypto.randomUUID(), { kind: "REDEEM", cardId, expectedVersion: 10 })));
  const gift = gifts.find(r => r.status === "fulfilled");
  if (!gift) throw new Error("Remise refusée");
  expect(gifts.find(r => r.status === "rejected")).toMatchObject({ reason: { code: "STALE_CARD" } });
  expect(await read()).toMatchObject({ version: 11, balance: 0 });
  const reverse = (actor: string, expectedVersion: number, operationId = gift.value.operationId) =>
    operate(db, actor, shop.id, crypto.randomUUID(), { kind: "REVERSE", operationId, expectedVersion, reason: "خطأ" });
  await expect(reverse(a.staff, 11)).rejects.toThrow("FORBIDDEN");
  await expect(reverse(a.owner, 11, one.operationId)).rejects.toThrow("LOW_BALANCE");
  expect(await reverse(a.owner, 11)).toMatchObject({ balanceAfter: 10 });
  await expect(reverse(a.owner, 12)).rejects.toThrow("INVALID_REVERSAL");
  await expect(operate(db, b.owner, b.id, crypto.randomUUID(),
    { kind: "EARN", cardId, expectedVersion: 12, confirmRecent: true })).rejects.toThrow("NOT_FOUND");
  await expect(db.operation.deleteMany()).rejects.toThrow();
  await expect(db.card.updateMany({ data: { balance: 4 } })).rejects.toThrow();
  const other = await issueCard(db, shop.slug);
  const shared = crypto.randomUUID();
  const race = await Promise.allSettled([earn(12, shared), earn(0, shared, other.cardId)]);
  expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
  expect(race.find(r => r.status === "rejected")).toMatchObject({ reason: { code: "KEY_REUSED" } });
  await admin.card.update({ where: { id: cardId }, data: { status: "BLOCKED" } });
  await expect(read()).rejects.toThrow("NOT_FOUND");
  await expect(earn(12)).rejects.toThrow("NOT_FOUND");
}, 30000);

it("isole Wallet, résiste aux pannes et converge vers le dernier solde avant désactivation", async () => {
  const shop = await createMerchant(db, a.owner, input);
  const fields = { title: "كارط", threshold: 2, color: "#7840dd", rewardLabel: "قهوة" };
  await changeProgram(db, a.owner, shop.id, { kind: "edit", fields: { ...fields, revision: 0 } });
  await changeProgram(db, a.owner, shop.id, { kind: "activate", fields: { ...fields, revision: 1 } });
  const { cardId, session } = await issueCard(db, shop.slug);
  const other = await issueCard(db, shop.slug);
  const key = "a".repeat(64);
  const wallet = new FakeWallet();
  const save = () => saveCard(db, wallet, key, cardId, session);
  const sync = () => synchronize(db, wallet, key);
  const earn = (expectedVersion: number) => operate(db, a.owner, shop.id, crypto.randomUUID(),
    { kind: "EARN", cardId, expectedVersion, confirmRecent: true });
  const where = { merchantId: shop.id, cardId };
  const due = () => admin.walletJob.updateMany({ where, data: { dueAt: new Date(0) } });
  const status = () => admin.walletJob.findFirstOrThrow({ where });
  await expect(saveCard(db, wallet, key, cardId, other.session)).rejects.toThrow("SESSION_INVALID");
  expect(wallet.calls).toBe(0);
  await expect(db.walletPass.findMany()).rejects.toThrow();
  await earn(0);
  expect(await admin.walletJob.count({ where })).toBe(0);
  wallet.beforeSync = async () => {
    expect(await admin.walletPass.findFirst({ where })).toMatchObject({ state: "PENDING" });
    await earn(1);
  };
  const [one, two] = await Promise.all([save(), save()]);
  wallet.beforeSync = undefined;
  expect(one).toEqual(two);
  expect(wallet.calls).toBe(1);
  const id = wallet.issuer + ".dima_card_" + cardId;
  expect(wallet.objects.get(id)).toMatchObject({ balance: 1, qr: (await webCard(db, cardId, session, key)).qr });
  expect(await status()).toMatchObject({ targetVersion: 2, attempts: 0 });
  const walletQr = wallet.objects.get(id)!.qr;
  expect(await scan(db, a.owner, shop.id, { qr: walletQr }, [key])).toMatchObject({ cardId, balance: 2 });
  wallet.fail = true;
  expect(await sync()).toMatchObject({ RETRY: 1 });
  expect(await sync()).toMatchObject({ jobs: 0 });
  const gift = await operate(db, a.owner, shop.id, crypto.randomUUID(), { kind: "REDEEM", cardId, expectedVersion: 2 });
  expect(gift.balanceAfter).toBe(0);
  expect(await scan(db, a.owner, shop.id, { qr: walletQr }, [key])).toMatchObject({ cardId, balance: 0 });
  await operate(db, a.owner, shop.id, crypto.randomUUID(),
    { kind: "REVERSE", operationId: gift.operationId, expectedVersion: 3, reason: "خطأ" });
  await earn(4);
  expect(await status()).toMatchObject({ targetVersion: 5, attempts: 1, lastErrorCode: "REMOTE" });
  for (let attempt = 2; attempt <= 5; attempt++) {
    await due();
    const result = await sync();
    expect(result[attempt === 5 ? "FAILED" : "RETRY"]).toBe(1);
  }
  await due();
  expect((await sync()).jobs).toBe(0);
  expect((await webCard(db, cardId, session, key)).balance).toBe(3);
  expect(await admin.operation.count({ where })).toBe(5);
  const operator = openDatabase(localDatabase(process.env.PILOT_DATABASE_URL, true));
  try {
    expect(await operator.$queryRaw`SELECT * FROM public.wallet_failures`).toHaveLength(1);
    expect(await operator.$queryRaw`SELECT public.wallet_retry(${shop.id}::uuid,${cardId}::uuid) AS ok`)
      .toEqual([{ ok: true }]);
  } finally { await operator.$disconnect(); }
  wallet.fail = false;
  const [stale] = await claim(db, null);
  expect(await claim(db, null)).toHaveLength(0);
  await admin.walletJob.updateMany({ where, data: { leaseUntil: new Date(0) } });
  const [live] = await claim(db, null);
  expect(await deliver(db, wallet, key, stale!)).toBe("STALE");
  expect((await status()).leaseToken).toBe(live!.leaseToken);
  expect(await deliver(db, wallet, key, live!)).toBe("DONE");
  expect(wallet.objects.get(id)?.balance).toBe(3);
  expect(await admin.walletPass.findFirst({ where })).toMatchObject({ syncedVersion: 5 });
  await due();
  expect((await sync()).DONE).toBe(1);
  await earn(5);
  wallet.beforeSync = async () => { await blockCard(db, a.owner, shop.id, cardId, "ضاعت"); };
  expect((await sync()).QUEUED).toBe(1);
  expect((await sync()).DONE).toBe(1);
  expect(wallet.objects.get(id)?.active).toBe(false);
  expect(await admin.walletJob.count({ where })).toBe(0);
  await expect(save()).rejects.toThrow("SESSION_INVALID");
  wallet.beforeSync = undefined;
  wallet.fail = true;
  await expect(saveCard(db, wallet, key, other.cardId, other.session)).rejects.toThrow("WALLET_UNAVAILABLE");
  expect((await webCard(db, other.cardId, other.session, key)).balance).toBe(0);
  await admin.walletJob.updateMany({ where: { cardId: other.cardId }, data: { dueAt: new Date(0) } });
  wallet.fail = false;
  expect((await sync()).DONE).toBe(1);
  expect(wallet.objects.size).toBe(2);
}, 30000);

const logo = "data:image/png;base64," + readFileSync("public/brand/icon-192.png").toString("base64");
const coffee = { title: "Café أطلس", color: "#673F2A", rewardLabel: "قهوة فابور", threshold: 5 };

it("refuse les écritures partielles et l’accès aux logos des autres commerces", async () => {
  const shop = await createMerchant(db, a.owner, input);
  const other = await createMerchant(db, b.owner, input);
  const first = await changeProgram(db, b.owner, other.id, { kind:"edit", fields:{ ...coffee, logo, revision:0 } });
  expect(first.logoId).toBeTruthy();
  const before = await readProgram(db, a.owner, shop.id);
  const mutate = (fields:object) => changeProgram(db, a.owner, shop.id, { kind:"edit",
    fields:{ revision:0, merchantName:"Changement", ...coffee, ...fields } });
  await expect(mutate({ logoId:first.logoId })).rejects.toThrow("INVALID_LOGO");
  await expect(mutate({ logo, color:"blue" })).rejects.toThrow("INVALID_INPUT");
  await expect(mutate({ logo:"https://example.org" })).rejects.toThrow("INVALID_LOGO");
  await expect(db.programLogo.findMany()).rejects.toThrow();
  await expect(db.walletDesign.findMany()).rejects.toThrow();
  await admin.subscription.update({ where:{merchantId:shop.id}, data:{ suspended:true } });
  await expect(readProgram(db,a.owner,shop.id)).rejects.toThrow("SHOP_RESTRICTED");
  await expect(mutate({ logo })).rejects.toThrow("SHOP_RESTRICTED");
  await admin.subscription.update({ where:{merchantId:shop.id}, data:{ suspended:false } });
  expect(await readProgram(db,a.owner,shop.id)).toEqual(before);
  expect(await admin.programLogo.count({where:{merchantId:shop.id}})).toBe(0);
  const race = await Promise.allSettled([mutate({logo}),mutate({logo})]);
  expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
  expect(await admin.programLogo.count({where:{merchantId:shop.id}})).toBe(1);
  const draft = await readProgram(db,a.owner,shop.id);
  await expect(changeProgram(db,a.owner,shop.id,{kind:"activate",fields:{...coffee,revision:draft.revision}}))
    .rejects.toThrow("PROGRAM_CHANGED");
  await changeProgram(db,a.owner,shop.id,{kind:"edit",fields:{revision:draft.revision,logoId:null}});
  expect(await admin.programLogo.count({where:{merchantId:shop.id}})).toBe(0);
  expect(await changeProgram(db,a.owner,shop.id,{kind:"edit",fields:{revision:draft.revision+1,merchantName:"Atlas"}}))
    .toMatchObject({revision:draft.revision+2,merchantName:"Atlas",title:coffee.title});
},30000);

it("préserve 4/5, le QR et les sessions, regroupe les designs de deux passes et reprend après panne", async () => {
  const shop = await createMerchant(db,a.owner,input);
  const change = (fields:object, revision:number) => changeProgram(db,a.owner,shop.id,{kind:"edit",fields:{revision,...fields}});
  const draft = await change({ ...coffee, merchantName:"Café Atlas", logo },0);
  await changeProgram(db,a.owner,shop.id,{kind:"activate",fields:{...coffee,revision:1,logoId:draft.logoId}});
  const one = await issueCard(db,shop.slug);
  const two = await issueCard(db,shop.slug);
  const key = "b".repeat(64);
  const wallet = new FakeWallet();
  const sync = () => synchronize(db,wallet,key);
  const earn = (expectedVersion:number) => operate(db,a.owner,shop.id,crypto.randomUUID(),
    {kind:"EARN",cardId:one.cardId,expectedVersion,confirmRecent:true});
  const read = (session = one.session) => webCard(db,one.cardId,session,key);
  const state = () => readProgram(db,a.owner,shop.id);
  const where = { programId: one.programId };
  const previous = process.env.GOOGLE_WALLET_ENABLED;
  process.env.GOOGLE_WALLET_ENABLED = "true";
  try {
    for (let i=0; i<4; i++) await earn(i);
    const original = await read();
    expect(original).toMatchObject({balance:4,remaining:1,logoId:draft.logoId,merchantName:"Café Atlas"});
    expect((await state()).sync).toBe("UNISSUED");
    expect((await sync()).jobs).toBe(0);
    for (const item of [one,two]) await saveCard(db,wallet,key,item.cardId,item.session);
    expect(wallet.designCalls).toBe(1);
    expect(wallet.classes.get(one.programId)).toMatchObject({ logoId:draft.logoId, color:coffee.color });
    expect((await state()).sync).toBe("SYNCED");
    await expect(change({threshold:9},2)).rejects.toThrow("PROGRAM_LOCKED");
    await expect(change({rewardLabel:"Autre"},2)).rejects.toThrow("PROGRAM_LOCKED");
    const next = await change({ ...modelFields("snack",false), logo },2);
    expect(next.logoId).not.toBe(draft.logoId);
    expect((await state()).sync).toBe("PENDING");
    const stale = await claimDesign(db,one.programId);
    expect(stale?.logoId).toBe(next.logoId);
    await change(defaults,3);
    expect(await deliverDesign(db,wallet,stale!)).toBe("QUEUED");
    expect((await state()).sync).toBe("PENDING");
    wallet.fail=true;
    expect(await sync()).toMatchObject({designs:1,RETRY:1});
    expect((await state()).sync).toBe("RETRY");
    expect(await read()).toMatchObject({balance:4,qr:original.qr,threshold:5,rewardLabel:coffee.rewardLabel,logoId:null});
    const restored = await recoverCard(db,one.recovery);
    expect(await read(restored.session)).toEqual(await read());
    await admin.programLogo.updateMany({where:{merchantId:shop.id},data:{retiredAt:new Date(0)}});
    const cleanup = () => db.$queryRaw`SELECT public.clean_logos() AS removed`;
    expect(await cleanup()).toEqual([{removed:0}]);
    for (let i=2;i<=5;i++) {
      await admin.walletDesign.update({where,data:{dueAt:new Date(0)}});
      await sync();
    }
    expect((await state()).sync).toBe("FAILED");
    const operator = openDatabase(localDatabase(process.env.PILOT_DATABASE_URL,true));
    try {
      expect(await operator.$queryRaw`SELECT public.retry_design(${shop.id}::uuid) AS ok`).toEqual([{ok:true}]);
    } finally { await operator.$disconnect(); }
    wallet.fail=false;
    expect(await sync()).toMatchObject({designs:1,DONE:1});
    expect((await state()).sync).toBe("SYNCED");
    expect(wallet.classes.get(one.programId)).toMatchObject({logoId:null,color:defaults.color});
    expect(wallet.classes.size).toBe(1);
    expect(wallet.calls).toBe(2);
    expect([...wallet.objects.values()].map(o=>o.balance)).toEqual([4,0]);
    expect(await cleanup()).toEqual([{removed:2}]);
    await admin.walletPass.updateMany({where:{cardId:two.cardId},data:{legacyTitle:coffee.title}});
    await change({title:"Atlas"},4);
    expect(await sync()).toMatchObject({jobs:1,designs:1});
    expect((await state()).sync).toBe("PENDING");
    expect(await sync()).toMatchObject({jobs:1,designs:0});
    expect((await state()).sync).toBe("SYNCED");
    expect(wallet.calls).toBe(3);
    await earn(4);
    expect(await read()).toMatchObject({balance:5,rewardsAvailable:1,qr:original.qr,lookupCode:original.lookupCode});
    expect(await sync()).toMatchObject({jobs:1,DONE:1});
    expect([...wallet.objects.values()].map(o=>o.balance)).toEqual([5,0]);
  } finally {
    if (previous===undefined) delete process.env.GOOGLE_WALLET_ENABLED;
    else process.env.GOOGLE_WALLET_ENABLED=previous;
  }
  expect((await state()).sync).toBe("DISABLED");
},30000);

it("cible les passes après commit, reprend les écritures concurrentes et respecte le délai après panne", async () => {
  const shop = await createMerchant(db,a.owner,input);
  await changeProgram(db,a.owner,shop.id,{kind:"edit",fields:{...coffee,revision:0}});
  await changeProgram(db,a.owner,shop.id,{kind:"activate",fields:{...coffee,revision:1}});
  const {cardId,session,programId} = await issueCard(db,shop.slug);
  const key = "a".repeat(64);
  const wallet = new FakeWallet();
  const push = () => synchronizeTarget(db,wallet,key,{cardId});
  const earn = (expectedVersion:number) => operate(db,a.owner,shop.id,crypto.randomUUID(),
    {kind:"EARN",cardId,expectedVersion,confirmRecent:true});
  await earn(0);
  expect((await push()).jobs).toBe(0);
  await saveCard(db,wallet,key,cardId,session);
  await earn(1);
  wallet.beforeSync = async () => {
    wallet.beforeSync = undefined;
    await earn(2);
    expect((await push()).jobs).toBe(0);
  };
  expect(await push()).toMatchObject({jobs:2,status:"DONE"});
  expect([...wallet.objects.values()][0]?.balance).toBe(3);
  expect((await push()).jobs).toBe(0);
  await changeProgram(db,a.owner,shop.id,{kind:"edit",fields:{color:"#993322",revision:2}});
  expect((await synchronizeTarget(db,wallet,key,{programId})).status).toBe("DONE");
  expect(wallet.classes.get(programId)?.color).toBe("#993322");
  wallet.fail=true;
  await earn(3);
  expect((await push()).status).toBe("RETRY");
  expect((await push()).jobs).toBe(0);
  wallet.fail=false;
  await admin.walletJob.updateMany({where:{cardId},data:{dueAt:new Date(0)}});
  expect((await synchronize(db,wallet,key)).DONE).toBe(1);
  await blockCard(db,a.owner,shop.id,cardId,"ضاعت");
  expect((await push()).status).toBe("DONE");
  expect([...wallet.objects.values()][0]?.active).toBe(false);
},30000);

it("consomme un lien une seule fois, révoque immédiatement et préserve les rôles", async () => {
  const { id } = await createMerchant(db, a.owner, input);
  const invite = () => createInvitation(db, a.owner, id);
  const old = await invite();
  const link = await invite();
  const row = await admin.invitation.findUniqueOrThrow({ where: { id: link.id } });
  expect(row.tokenHash).toBe(digest(link.token));
  expect(Math.abs(row.expiresAt.getTime() - row.createdAt.getTime() - 86400000)).toBeLessThan(100);
  await expect(useInvitation(db, a.owner, link.token, true)).rejects.toThrow("ALREADY_MEMBER");
  expect(await useInvitation(db, b.owner, link.token, false)).toMatchObject({ merchantId: id });
  const race = await Promise.allSettled([a.staff,b.owner].map(user => useInvitation(db, user, link.token, true)));
  expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
  expect(race.find(r => r.status === "rejected")).toMatchObject({ reason: { code: "INVITE_INVALID" } });
  const team = await readTeam(db, a.owner, id);
  expect(team.staff).toHaveLength(1);
  const staff = team.staff[0]!;
  expect((await readMerchant(db, staff.clerkUserId, id)).role).toBe("STAFF");
  await expect(createInvitation(db, staff.clerkUserId, id)).rejects.toThrow("FORBIDDEN");
  await expect(report(db, staff.clerkUserId, id)).rejects.toThrow("FORBIDDEN");
  await expect(revoke(db, b.owner, b.id, staff.id, "staff")).rejects.toThrow("NOT_FOUND");
  await revoke(db, a.owner, id, staff.id, "staff");
  await expect(readMerchant(db, staff.clerkUserId, id)).rejects.toThrow("NOT_FOUND");
  await expect(useInvitation(db, staff.clerkUserId, old.token, true)).rejects.toThrow("INVITE_INVALID");
  await revoke(db, a.owner, id, old.id, "invitations");
  await expect(useInvitation(db, "user_other", old.token, true)).rejects.toThrow("INVITE_INVALID");
  const expired = await invite();
  await admin.invitation.update({ where: { id: expired.id }, data: { expiresAt: new Date(0) } });
  await expect(useInvitation(db, "user_other", expired.token, true)).rejects.toThrow("INVITE_INVALID");
  await useInvitation(db, staff.clerkUserId, (await invite()).token, true);
  expect((await readTeam(db, a.owner, id)).staff[0]?.id).toBe(staff.id);
  expect((await readMerchant(db, a.owner, id)).role).toBe("OWNER");
}, 20000);

it("compte deux journées locales, exclut les corrections et bloque toutes les sessions", async () => {
  const fields = { title: "كارط", threshold: 2, color: "#7840dd", rewardLabel: "قهوة" };
  for (const timezone of ["Africa/Casablanca", "America/New_York"]) {
    const shop = await createMerchant(db, a.owner, { ...input, timezone });
    await changeProgram(db, a.owner, shop.id, { kind: "edit", fields: { ...fields, revision: 0 } });
    await changeProgram(db, a.owner, shop.id, { kind: "activate", fields: { ...fields, revision: 1 } });
    const issued = await issueCard(db, shop.slug);
    const { cardId } = issued;
    const second = await recoverCard(db, issued.recovery);
    const key = "b".repeat(64);
    const { qr } = await webCard(db, cardId, issued.session, key);
    const at = new Date("2025-03-09T04:30:00Z");
    await admin.card.update({ where: { id: cardId }, data: { createdAt: at } });
    for (const expectedVersion of [0,1]) {
      await operate(db, a.owner, shop.id, crypto.randomUUID(),
        { kind: "EARN", cardId, expectedVersion, confirmRecent: true });
    }
    const gift = await operate(db, a.owner, shop.id, crypto.randomUUID(),
      { kind: "REDEEM", cardId, expectedVersion: 2 });
    await admin.operation.updateMany({ where: { cardId }, data: { createdAt: at } });
    const day = timezone === "Africa/Casablanca" ? "2025-03-09" : "2025-03-08";
    const daily = () => report(db, a.owner, shop.id, { day });
    expect(await daily()).toMatchObject({ cards: 1, visits: 2, rewards: 1 });
    expect(await report(db, a.owner, shop.id, { day: day.endsWith("08") ? "2025-03-09" : "2025-03-08" }))
      .toMatchObject({ cards: 0, visits: 0, rewards: 0 });
    await operate(db, a.owner, shop.id, crypto.randomUUID(),
      { kind: "REVERSE", operationId: gift.operationId, reason: "خطأ", expectedVersion: 3 });
    expect(await daily()).toMatchObject({ cards: 1, visits: 2, rewards: 0 });
    expect((await activity(db, a.owner, shop.id, { day })).items.find(i => i.id === gift.operationId)?.corrected).toBe(true);
    await expect(blockCard(db,b.owner,b.id,cardId,"خطأ")).rejects.toThrow("NOT_FOUND");
    await blockCard(db, a.owner, shop.id, cardId, "ضاعت");
    for (const session of [issued.session,second.session]) {
      await expect(webCard(db, cardId, session, key)).rejects.toThrow("SESSION_INVALID");
    }
    expect(await admin.cardSession.count({ where: { cardId, revokedAt: null } })).toBe(0);
    await expect(scan(db, a.owner, shop.id, { qr }, [key])).rejects.toThrow("NOT_FOUND");
    await expect(recoverCard(db, issued.recovery)).rejects.toThrow("RECOVERY_INVALID");
  }
}, 30000);

it("admin valide un compte vierge et applique un plafond atomique",async()=>{
 const {mutate}=await import("../../src/modules/admin/mutations");
 const platform=openDatabase(localDatabase(process.env.ADMIN_DATABASE_URL,true));
 const target="user_quotaTest";
 try{
  await mutate({db:platform,actor:"user_admin"},{kind:"pilot",target,enabled:true,reason:"Premier commerce"});
  const results=await Promise.allSettled([createMerchant(db,target,input),createMerchant(db,target,input)]);
  expect(results.filter(x=>x.status==="fulfilled")).toHaveLength(1);
  expect(await platform.platformAudit.count({where:{target}})).toBe(1);
  await expect(platform.platformAudit.deleteMany({where:{target}})).rejects.toThrow();
  await expect(db.platformAudit.findMany()).rejects.toThrow();
  const ctx = {db:platform,actor:"user_admin"};
  const reason = "Ajustement de plafond";
  const first = await platform.membership.findFirstOrThrow({where:{clerkUserId:target,role:"OWNER"}});
  await mutate(ctx,{kind:"shop",target:first.merchantId,enabled:false,reason});
  await expect(createMerchant(db,target,input)).rejects.toThrow("QUOTA_REACHED");
  await admin.membership.create({data:{merchantId:a.id,clerkUserId:target,role:"STAFF"}});
  await mutate(ctx,{kind:"quota",target,quota:2,reason});
  await createMerchant(db,target,input);
  await mutate(ctx,{kind:"quota",target,quota:1,reason});
  expect(await platform.membership.count({where:{clerkUserId:target,role:"OWNER"}})).toBe(2);
  await expect(createMerchant(db,target,input)).rejects.toThrow("QUOTA_REACHED");
 }finally{await platform.$disconnect()}
});

it("cumule les restrictions, conserve les lectures et recalcule les indicateurs",async()=>{
 const {mutate}=await import("../../src/modules/admin/mutations");
 const {metrics}=await import("../../src/modules/admin/metrics");
 const {localDay,shift}=await import("../../src/modules/admin/calendar");
 const platform=openDatabase(localDatabase(process.env.ADMIN_DATABASE_URL,true));
 const ctx={db:platform,actor:"user_admin"};
 const reason="Essai technique";
 const shop=await createMerchant(db,a.owner,input);
 const target=shop.id;
 const fields={title:"Programme",color:"#112233",threshold:2,rewardLabel:"Café"};
 const user="user_teamLocal";
 const today=localDay();
 try{
  await changeProgram(db,a.owner,target,{kind:"edit",fields:{...fields,revision:0}});
  await changeProgram(db,a.owner,target,{kind:"activate",fields:{...fields,revision:1}});
  await admin.membership.create({data:{merchantId:target,clerkUserId:user,role:"STAFF"}});
  const {cardId,session}=await issueCard(db,shop.slug);
  const earn=(actor:string)=>operate(db,actor,target,crypto.randomUUID(),{kind:"EARN",cardId,expectedVersion:0});
  await mutate(ctx,{kind:"suspend",target:user,enabled:true,reason});
  await expect(earn(user)).rejects.toThrow("ACCOUNT_SUSPENDED");
  const visit=await earn(a.owner);
  const visits=async()=> (await metrics(platform,today,today,new Map([[a.owner,Date.now()]]))).series[0]!.visits;
  const initial=await visits();
  const reverse=()=>operate(db,a.owner,target,crypto.randomUUID(),{kind:"REVERSE",operationId:visit.operationId,reason,expectedVersion:1});
  await mutate(ctx,{kind:"shop",target,enabled:false,reason});
  await expect(issueCard(db,shop.slug)).rejects.toThrow();
  expect((await webCard(db,cardId,session,"x".repeat(64))).balance).toBe(1);
  expect((await report(db,a.owner,target)).visits).toBe(1);
  await expect(reverse()).rejects.toThrow("SHOP_RESTRICTED");
  await admin.subscription.update({where:{merchantId:target},data:{suspended:true}});
  await mutate(ctx,{kind:"shop",target,enabled:true,reason});
  await expect(reverse()).rejects.toThrow("SHOP_RESTRICTED");
  await mutate(ctx,{kind:"suspend",target:user,enabled:false,reason});
  await expect(earn(user)).rejects.toThrow("SHOP_RESTRICTED");
  await admin.subscription.update({where:{merchantId:target},data:{suspended:false,trial:true,
    starts:new Date(shift(today,-5)),ends:new Date(shift(today,-1))}});
  await expect(issueCard(db,shop.slug)).rejects.toThrow();
  await expect(operate(db,user,target,crypto.randomUUID(),{kind:"REDEEM",cardId,expectedVersion:1})).rejects.toThrow("SHOP_RESTRICTED");
  await admin.subscription.update({where:{merchantId:target},data:{ends:new Date(today)}});
  await reverse();
  expect(await visits()).toBe(initial-1);
 }finally{await platform.$disconnect()}
},30000);

it("encaisse une seule fois, empêche les écrasements et annule la transaction en cas de panne",async()=>{
 const {bill}=await import("../../src/modules/admin/billing");
 const {coverage}=await import("../../src/modules/admin/terms");
 const {localDay,shift}=await import("../../src/modules/admin/calendar");
 const platform=openDatabase(localDatabase(process.env.ADMIN_DATABASE_URL,true));
 const ctx={db:platform,actor:"user_admin"};
 const today=localDay();
 const shop=await createMerchant(db,a.owner,input);
 const target=shop.id;
 const common={target,today,reason:"Renouvellement"};
 const where={merchantId:target};
 const current=()=>platform.subscription.findUniqueOrThrow({where});
 const payment=(revision:number,ends:string|null)=>({...common,kind:"payment" as const,revision,amount:12345,
    method:"Espèces" as const,paidOn:today,key:crypto.randomUUID(),months:1,resume:today,...coverage(ends,today,1,today)});
 try{
  expect(await current()).toMatchObject({plan:"Pilote",ends:null,price:0});
  await bill(ctx,{...common,kind:"pause",enabled:true,revision:0});
  const p=payment(1,null);
  await Promise.all([bill(ctx,p),bill(ctx,p)]);
  const first=await current();
  expect(first.suspended).toBe(true);
  expect(first.revision).toBe(2);
  expect(await platform.payment.count({where})).toBe(1);
  await expect(bill(ctx,{...p,amount:555})).rejects.toThrow("KEY_REUSED");
  const p2=payment(2,p.end);
  expect(p2.start).toBe(shift(p.end,1));
  await bill(ctx,p2);
  const reversal={...common,kind:"correct" as const,key:crypto.randomUUID(),original:p.key,restore:true,revision:3};
  await expect(bill(ctx,reversal)).rejects.toThrow("STALE_CARD");
  await bill(ctx,{...reversal,restore:false});
  expect((await current()).ends).toEqual(new Date(p2.end));
  expect((await platform.payment.aggregate({where,_sum:{amount:true}}))._sum.amount).toBe(p2.amount);
  await bill(ctx,{...reversal,original:p2.key,revision:4,key:crypto.randomUUID()});
  expect((await current()).ends).toEqual(new Date(p.end));
  await bill(ctx,{...common,kind:"pause",enabled:false,revision:5});
  expect((await current()).ends).toEqual(new Date(p.end));
  await admin.$executeRawUnsafe("REVOKE INSERT ON platform_audit FROM dima_platform");
  try{
    await expect(bill(ctx,payment(6,p.end))).rejects.toThrow();
    expect((await current()).revision).toBe(6);
    expect(await platform.payment.count({where})).toBe(4);
  }finally{await admin.$executeRawUnsafe("GRANT INSERT ON platform_audit TO dima_platform")}
  const trial = {plan:"Standard" as const,price:9900,trial:true,starts:shift(today,-10),ends:shift(today,-2)};
  await bill(ctx,{...common,kind:"contract",revision:6,terms:trial});
  const late = payment(7,trial.ends);
  await bill(ctx,late);
  expect(await current()).toMatchObject({trial:false,starts:new Date(today),ends:new Date(late.end)});
  await bill(ctx,{...common,kind:"contract",revision:8,terms:{...trial,trial:false,price:14500,starts:today,ends:late.end}});
  expect(await platform.payment.findUniqueOrThrow({where:{id:late.key}})).toMatchObject({amount:12345,price:9900});
  expect((await current()).price).toBe(14500);
 }finally{await platform.$disconnect()}
},30000);
it("Apple, coexistence, reprise, annulation et blocage", () => appleIntegration(db,admin), 20000);

it("partage uniquement le profil public, garde le numéro membre et le QR après édition", async () => {
  const shop = await createMerchant(db,a.owner,input);
  const fields = {title:"وفاء", color:"#146345", threshold:6, rewardLabel:"قهوة"};
  await changeProgram(db,a.owner,shop.id,{kind:"edit",fields:{...fields,revision:0}});
  await changeProgram(db,a.owner,shop.id,{kind:"activate",fields:{...fields,revision:1}});
  const first = await issueCard(db,shop.slug,"نور");
  const anonymous = await issueCard(db,shop.slug);
  const read = () => webCard(db,first.cardId,first.session,"a".repeat(64));
  const before = await read();
  expect(before.firstName).toBe("نور");
  expect(before.memberId).toMatch(/^[0-9a-f]{20}$/);
  expect(before.memberId).not.toBe(before.lookupCode);
  expect((await webCard(db,anonymous.cardId,anonymous.session,"a".repeat(64))).firstName).toBeNull();
  const profile={hours:{value:"8–18",visible:true},phone:{value:"+212600000000",visible:false}};
  const set = (actor:string,previous:object,replacement:object) => asActor(db,actor,async tx => {
    const [row] = await tx.$queryRaw<{ok:boolean}[]>`SELECT public.save_shop_profile(${shop.id}::uuid,
      ${JSON.stringify(previous)}::jsonb,${JSON.stringify(replacement)}::jsonb) AS ok`;
    return row?.ok;
  });
  expect(await set(b.owner,{},profile)).toBe(false);
  expect(await set(a.staff,{},profile)).toBe(false);
  expect(await set(a.owner,{},profile)).toBe(true);
  const wallet=new FakeWallet();
  await saveCard(db,wallet,"a".repeat(64),first.cardId,first.session);
  expect(wallet.classes.get(first.programId)?.profile).toEqual({hours:"8–18"});
  expect((await read()).profile).toEqual({hours:"8–18"});
  expect(await set(a.owner,{},{})).toBe(false);
  expect(await set(a.owner,profile,{})).toBe(true);
  await synchronizeTarget(db,wallet,"a".repeat(64),{programId:first.programId});
  expect(wallet.classes.get(first.programId)?.profile).toEqual({});
  const rename=async (session:string) => (await db.$queryRaw<{ok:boolean}[]>`SELECT public.card_name(
    ${first.cardId}::uuid,${digest(session)},NULL) AS ok`)[0]?.ok;
  expect(await rename(anonymous.session)).toBe(false);
  await db.$queryRaw`SELECT public.card_name(${first.cardId}::uuid,${digest(first.session)},'Lina')`;
  const [inFlight] = await claim(db,first.cardId);
  expect(inFlight?.firstName).toBe("Lina");
  expect(await rename(first.session)).toBe(true);
  await deliver(db,wallet,"a".repeat(64),inFlight!);
  const [retry] = await claim(db,first.cardId);
  expect(retry).toMatchObject({firstName:null,version:0});
  await deliver(db,wallet,"a".repeat(64),retry!);
  expect(await read()).toMatchObject({firstName:null,memberId:before.memberId,qr:before.qr,balance:0,profile:{}});
});
