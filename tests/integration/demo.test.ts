import { randomUUID } from "node:crypto";
import { afterAll, expect, it, vi } from "vitest";
import { demo, localDatabase } from "../../prisma/demo";
import { openDatabase } from "../../src/server/database";
import { digest } from "../../src/modules/cards/crypto";
import { example, type DemoRequest, type Snapshot } from "../../src/modules/demo/model";
import { cleanDemo, runDemo } from "../../src/modules/demo/service";
import { scan } from "../../src/modules/loyalty/service";

const db = openDatabase(localDatabase(process.env.DATABASE_URL, true));
const admin = openDatabase(localDatabase(process.env.SEED_DATABASE_URL, true));
afterAll(async () => { await Promise.all([db.$disconnect(), admin.$disconnect()]); });
const g = { issuer: "123", demoId: (id: string) => "123.cliyan_demo_" + id,
  createSaveLink: (id: string) => "save/" + id, syncDemo: vi.fn<(s: Snapshot) => Promise<void>>().mockResolvedValue(undefined) };
const limits = { ip: 3, minute: 20, day: 100, actionsDay: 3000, actionsIp: 120 };
const prepare = { action: "prepare", design: example("cafe"), step: 0 } as const;
function client(ip = randomUUID(), config = limits) {
  const hash = digest(randomUUID());
  const post = (command: DemoRequest, fresh = false) => runDemo(db, g, config, command, hash, ip, fresh);
  return { hash, create: async () => (await post(prepare, true)).state!,
    resume: () => post(prepare),
    send: (s: Snapshot, action: "visit" | "give" | "open" | "restart" | "end", key = randomUUID()) =>
      post({ action, version: s.version, generation: s.generation, key }) };
}

it("isole deux visiteurs et sérialise visites, rejeux, retours et remise", async () => {
  await expect(db.demoSession.findMany()).rejects.toThrow();
  const a = client(), b = client();
  const [s, other] = await Promise.all([a.create(), b.create()]);
  expect(s.generation).not.toBe(other.generation);
  expect(Date.parse(s.expires) - Date.now()).toBeGreaterThan(86390000);
  await expect(b.send(s, "visit")).rejects.toMatchObject({ code: "SESSION_INVALID" });
  expect(g.syncDemo).not.toHaveBeenCalled();
  const opened = await a.send(s, "open");
  expect(opened.url).toBe("save/" + g.demoId(s.generation));
  expect((await a.send(s, "open")).url).toBe(opened.url);
  expect((await a.resume()).state).toEqual(opened.state);
  expect((await a.send(s, "give")).stale).toBe(true);
  const key = randomUUID();
  const visits = await Promise.all([a.send(s, "visit", key), a.send(s, "visit", key)]);
  expect(visits.filter(r => r.stale)).toHaveLength(1);
  const one = (await a.resume()).state!;
  expect(one.step).toBe(1);
  expect((await a.send(one, "visit", key)).stale).toBe(true);
  const ready = (await a.send(one, "visit")).state!;
  expect(ready.step).toBe(2);
  const rewards = await Promise.all([a.send(ready, "give"), a.send(ready, "give")]);
  expect(rewards.filter(r => r.stale)).toHaveLength(1);
  const done = (await a.resume()).state!;
  expect(done).toMatchObject({ step: 3, version: 3 });
  expect((await a.send(done, "give")).stale).toBe(true);
  expect((await a.send(done, "restart")).state).toMatchObject({ step: 0, version: 4 });
  expect(g.syncDemo.mock.calls.map(([v]) => v.step)).toEqual([0, 1, 2, 3, 0]);
  expect((await b.resume()).state).toEqual(other);
  await expect(scan(db, demo[0].owner, demo[0].id, { qr: g.demoId(s.generation) }, ["a".repeat(64)])).rejects.toThrow();
  expect(await admin.card.count({ where: { id: s.generation } })).toBe(0);
  expect(await admin.operation.count({ where: { cardId: s.generation } })).toBe(0);
  expect((await b.send(other, "end")).ended).toBe(true);
  await expect(b.resume()).rejects.toMatchObject({ code: "SESSION_INVALID" });
});

it("plafonds atomiques, même objet, panne bornée, expiration et purge", async () => {
  const ip = randomUUID();
  const a = client(ip, { ...limits, ip: 1 });
  const s = await a.create();
  await expect(client(ip, { ...limits, ip: 1 }).create()).rejects.toMatchObject({ code: "RATE_LIMITED" });
  await expect(client(randomUUID(), { ...limits, day: 1 }).create()).rejects.toMatchObject({ code: "RATE_LIMITED" });
  const attempts = await Promise.all([1,2,3,4].map(() => client(ip).create().catch(() => null)));
  expect(attempts.filter(Boolean)).toHaveLength(2);
  const limited = client(randomUUID(), { ...limits, minute: 1 });
  const capped = await limited.create();
  await expect(limited.send(capped, "open")).rejects.toMatchObject({ code: "RATE_LIMITED" });
  g.syncDemo.mockClear().mockRejectedValue(new Error("indisponible"));
  await a.send(s, "open");
  const one = (await a.send(s, "visit")).state!;
  expect(one).toMatchObject({ pending: true, step: 1 });
  expect(g.syncDemo).toHaveBeenCalledTimes(1);
  const where = { hash: a.hash };
  for (let i=0; i<6; i++) {
    await admin.demoSession.update({ where, data: { due: new Date(0) } });
    await runDemo(db, g, limits, { action: "worker" }, "", "");
  }
  expect(g.syncDemo).toHaveBeenCalledTimes(5);
  expect(g.syncDemo.mock.calls.at(-1)![0]).toEqual(one);
  await admin.demoSession.update({ where, data: { expires: new Date(0) } });
  await expect(a.send(one, "visit")).rejects.toMatchObject({ code: "SESSION_INVALID" });
  expect(await cleanDemo(db)).toBeGreaterThan(0);
  expect(await admin.demoSession.findUnique({ where })).toBeNull();
  expect(await admin.demoAction.count({ where: { generation: s.generation } })).toBe(0);
  expect(await admin.demoCounter.findUnique({ where: { bucket: "issue:ip:" + ip } })).toMatchObject({ total: 3 });
});

it("reprend le dernier solde après panne et refuse une confirmation tardive", async () => {
  g.syncDemo.mockReset().mockResolvedValue(undefined);
  const a = client();
  const initial = await a.create();
  const first = await a.send(initial, "open");
  g.syncDemo.mockRejectedValueOnce(new Error("indisponible"));
  const one = (await a.send(initial, "visit")).state!;
  const ready = (await a.send(one, "visit")).state!;
  expect(ready).toMatchObject({ step: 2, pending: true });
  expect(g.syncDemo).toHaveBeenCalledTimes(2);
  const where = { hash: a.hash };
  const old = randomUUID();
  await admin.demoSession.update({ where, data: { due: new Date(0), lease: old, leaseUntil: new Date(0) } });
  const retry = await runDemo(db, g, limits, { action: "worker" }, "", "");
  expect(retry.state).toEqual({ ...ready, pending: false });
  expect(g.syncDemo.mock.calls.at(-1)![0]).toEqual(ready);
  const [late] = await db.$queryRaw<{ result: object }[]>`SELECT public.demo_finish(
    ${ready.generation}::uuid,${old}::uuid,${ready.version}::int,false) AS result`;
  expect(late!.result).toEqual({ error: "SESSION_INVALID" });
  expect((await a.send(ready, "open")).url).toBe(first.url);
  expect(g.syncDemo).toHaveBeenCalledTimes(3);
});
