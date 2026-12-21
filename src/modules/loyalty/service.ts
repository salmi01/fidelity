import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";
import type { Database } from "../../server/database";
import { asActor } from "../merchants/service";
import { AccessError } from "../merchants/errors";
import { digest, matchesQr } from "../cards/crypto";
import { progress } from "../cards/progress";
import { calculate } from "./rules";
import type { Intent, ScanInput } from "./input";

type Tx = Prisma.TransactionClient;
type Locked = {
  cardId: string; qrVersion: number; suffix: string; balance: number; version: number;
  threshold: number; rewardLabel: string; recent: boolean; owner: boolean;
};

async function lock(tx: Tx, shop: string, id: string | null, code: string | null = null) {
  const [card] = await tx.$queryRaw<Locked[]>`
    SELECT * FROM public.checkout_card(${shop}::uuid,${id}::uuid,${code}::text)`;
  if (!card) throw new AccessError("NOT_FOUND");
  return card;
}

async function snapshot(tx: Tx, merchantId: string, card: Locked, before?: number) {
  const { cardId, balance, version, suffix, rewardLabel, threshold, recent } = card;
  const rows = card.owner ? await tx.operation.findMany({
    where: { merchantId, cardId, versionAfter: { lt: before } },
    select: { id: true, versionAfter: true, kind: true, delta: true, createdAt: true,
      corrections: { select: { id: true } } },
    orderBy: { versionAfter: "desc" }, take: 6,
  }) : [];
  const history = rows.slice(0, 5).map(({ corrections, createdAt, ...row }) => ({
    ...row, createdAt: createdAt.toISOString(), reversible: row.kind !== "REVERSE" && !corrections.length,
  }));
  return { cardId, balance, version, suffix, rewardLabel, threshold, recent, history,
    before: rows.length > 5 ? history.at(-1)?.versionAfter : undefined,
    rewardsAvailable: progress(balance, threshold).rewardsAvailable };
}
export type CheckoutCard = Awaited<ReturnType<typeof snapshot>>;

export function scan(db: Database, actor: string, merchantId: string, input: ScanInput, keys: string[]) {
  return asActor(db, actor, async (tx) => {
    const id = "qr" in input ? input.qr.split(".")[2] : null;
    if ("qr" in input && !z.uuid().safeParse(id).success) throw new AccessError("NOT_FOUND");
    const card = await lock(tx, merchantId, id ?? null, "lookupCode" in input ? input.lookupCode : null);
    if ("qr" in input && !matchesQr(input.qr, { ...card, merchantId }, keys)) throw new AccessError("NOT_FOUND");
    return snapshot(tx, merchantId, card);
  });
}

export function historyPage(db: Database, actor: string, merchantId: string, cardId: string, before: number) {
  return asActor(db, actor, async (tx) => {
    const card = await lock(tx, merchantId, cardId);
    if (!card.owner) throw new AccessError("FORBIDDEN");
    return snapshot(tx, merchantId, card, before);
  });
}

export async function operate(db: Database, actor: string, merchantId: string, key: string, input: Intent) {
  const reverse = input.kind === "REVERSE";
  const reason = reverse ? input.reason : null;
  const requestHash = digest(JSON.stringify([actor, merchantId, input.kind,
    reverse ? input.operationId : input.cardId, input.expectedVersion, reason,
    input.kind === "EARN" && !!input.confirmRecent]));
  const execute = (collision: boolean) => asActor(db, actor, async (tx) => {
    const [rights] = await tx.$queryRaw<{ok:boolean}[]>`
      SELECT public.shop_writable(id) AS ok FROM merchants WHERE id=${merchantId}::uuid`;
    if (rights && !rights.ok) throw new AccessError("SHOP_RESTRICTED");
    const target = reverse ? await tx.operation.findFirst({
      where: { merchantId, id: input.operationId }, select: { cardId: true },
    }) : input;
    if (!target) throw new AccessError("NOT_FOUND");
    const { cardId } = target;
    const card = await lock(tx, merchantId, cardId);
    if (reverse && !card.owner) throw new AccessError("FORBIDDEN");
    const where = { merchantId_key: { merchantId, key } };
    const previous = await tx.operation.findUnique({ where });
    if (previous && previous.requestHash !== requestHash) throw new AccessError("KEY_REUSED");
    if (!previous && collision) throw new AccessError("STALE_CARD");
    let result = previous;
    if (!result) {
      const original = reverse ? await tx.operation.findFirstOrThrow({
        where: { merchantId, cardId, id: input.operationId },
        select: { kind: true, delta: true, corrections: { select: { id: true } } },
      }) : undefined;
      const change = calculate(card, input, original);
      result = await tx.operation.create({ data: {
        merchantId, cardId, actorClerkId: actor, key, requestHash, kind: input.kind,
        reversesId: reverse ? input.operationId : null, reason, ...change,
      } });
    }
    const { id, balanceAfter, versionAfter } = result;
    return { operationId: id, balanceAfter, versionAfter,
      rewardsAvailable: progress(balanceAfter, card.threshold).rewardsAvailable,
      current: await snapshot(tx, merchantId, await lock(tx, merchantId, cardId)) };
  });
  try {
    return await execute(false);
  } catch (error) {
    // Deux cartes distinctes peuvent réclamer la même clé. Relire après rollback, sans réécrire.
    if (error instanceof Error && "code" in error && error.code === "P2002") return execute(true);
    throw error;
  }
}
