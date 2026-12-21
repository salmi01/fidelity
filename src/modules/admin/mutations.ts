import type { Database } from "../../server/database";
import type { Prisma } from "../../generated/prisma/client";
import { AccessError } from "../merchants/errors";
import type { Change } from "./input";

export type Tx = Prisma.TransactionClient;
export type Context = { db: Database; actor: string };
export async function audit(
  tx: Tx,
  actor: string,
  action: string,
  target: string,
  reason: string,
  changes: Prisma.InputJsonObject,
) {
  await tx.platformAudit.create({ data: { actor, action, target, reason, changes } });
}
export async function mutate(
  { db, actor }: Context,
  input: Extract<Change, { kind: "pilot" | "quota" | "suspend" | "shop" | "note" }>,
) {
  const { kind, target, reason } = input;
  return db.$transaction(async (tx) => {
    let changes: Prisma.InputJsonObject;
    if (kind === "shop" || kind === "note") {
      const [row] = await tx.$queryRaw<
        { status: string }[]
      >`SELECT status::text FROM merchants WHERE id=${target}::uuid FOR UPDATE`;
      if (!row) throw new AccessError("NOT_FOUND");
      if (kind === "note") {
        const note = await tx.platformNote.create({ data: { merchantId: target, actor, body: input.body } });
        changes = { noteId: note.id };
      } else {
        const status = input.enabled ? "ACTIVE" : "SUSPENDED";
        await tx.merchant.update({ where: { id: target }, data: { status }, select: { id: true } });
        changes = { before: row.status, after: status };
      }
    } else {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${target},101))`;
      if (kind === "pilot") {
        const where = { clerkUserId: target };
        const old = await tx.pilotAccess.findUnique({ where });
        await tx.pilotAccess.upsert({
          where,
          update: { enabled: input.enabled },
          create: { ...where, enabled: input.enabled },
        });
        changes = { before: old?.enabled ?? null, after: input.enabled };
      } else {
        if (kind === "suspend" && target === actor) throw new AccessError("FORBIDDEN");
        const where = { userId: target };
        const old = await tx.platformUser.findUnique({ where });
        const update =
          kind === "quota"
            ? { quota: input.quota }
            : { suspended: input.enabled, reason: input.enabled ? reason : null };
        await tx.platformUser.upsert({ where, create: { ...where, ...update }, update });
        changes =
          kind === "quota"
            ? { before: old?.quota ?? 1, after: input.quota }
            : { before: old?.suspended ?? false, after: input.enabled };
      }
    }
    await audit(tx, actor, kind, target, reason, changes);
    return { ok: true };
  });
}
