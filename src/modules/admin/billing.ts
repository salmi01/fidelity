import { digest } from "../cards/crypto";
import { AccessError } from "../merchants/errors";
import { day, localDay } from "./calendar";
import { coverage, terms, ymd } from "./terms";
import type { Subscription } from "../../generated/prisma/client";
import type { Change } from "./input";
import { audit, type Context } from "./mutations";

export function snapshot(s: Subscription) {
  return terms.parse({
    plan: s.plan,
    price: s.price,
    starts: ymd(s.starts),
    ends: s.ends ? ymd(s.ends) : null,
    trial: s.trial,
  });
}
type Bill = Extract<Change, { kind: "contract" | "pause" | "payment" | "correct" | "extend" }>;
export async function bill({ db, actor }: Context, input: Bill) {
  const { target: merchantId, kind, reason } = input;
  const hash = digest(JSON.stringify([actor, input]));
  return db.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<
      { revision: number }[]
    >`SELECT revision FROM subscriptions WHERE merchant_id=${merchantId}::uuid FOR UPDATE`;
    if (!locked) throw new AccessError("NOT_FOUND");
    if (kind === "payment" || kind === "correct") {
      const replay = await tx.payment.findUnique({ where: { id: input.key } });
      if (replay) {
        if (replay.requestHash !== hash) throw new AccessError("KEY_REUSED");
        return { ok: true, id: replay.id };
      }
    }
    const today = localDay();
    if (locked.revision !== input.revision || today !== input.today) throw new AccessError("STALE_CARD");
    const where = { merchantId };
    const sub = await tx.subscription.findUniqueOrThrow({ where });
    const revision = sub.revision + 1;
    const before = snapshot(sub);
    if (kind === "pause") {
      await tx.subscription.update({
        where,
        data: { suspended: input.enabled, suspensionReason: input.enabled ? reason : null, revision },
      });
      await audit(tx, actor, kind, merchantId, reason, { before: sub.suspended, after: input.enabled });
      return { ok: true };
    }
    let after = before,
      rightsRevision = sub.rightsRevision;
    let payment = null;
    if (kind === "contract") {
      after = input.terms;
      if (
        after.starts > today ||
        (after.ends ? after.ends < after.starts : after.trial || after.plan !== "Pilote" || after.price !== 0)
      )
        throw new AccessError("INVALID_INPUT");
      rightsRevision = revision;
    } else if (kind === "correct") {
      const p = await tx.payment.findUnique({ where: { id: input.original }, include: { correction: true } });
      if (!p || p.merchantId !== merchantId || p.reverses || p.correction || input.key === p.id)
        throw new AccessError("INVALID_INPUT");
      if (input.restore) {
        if (p.revision !== sub.rightsRevision) throw new AccessError("STALE_CARD");
        after = terms.parse(p.previous);
        rightsRevision = revision;
      }
      payment = await tx.payment.create({
        data: {
          id: input.key,
          merchantId,
          amount: -p.amount,
          paidOn: new Date(today),
          coveredFrom: p.coveredFrom,
          coveredTo: p.coveredTo,
          price: p.price,
          plan: p.plan,
          method: p.method,
          reverses: p.id,
          previous: before,
          requestHash: hash,
          revision,
        },
      });
    } else {
      const { start, end } = coverage(before.ends, input.resume, input.months, today);
      const ongoing = !!before.ends && before.ends >= today;
      if (
        start !== input.start ||
        end !== input.end ||
        !day.safeParse(end).success ||
        (!ongoing && start > today) ||
        (before.ends && !ongoing && start <= before.ends)
      )
        throw new AccessError("INVALID_INPUT");
      after = {
        ...before,
        starts: ongoing ? before.starts : start,
        ends: end,
        trial: kind === "extend" && before.trial,
      };
      rightsRevision = revision;
      if (kind === "payment") {
        if (input.paidOn > today) throw new AccessError("INVALID_INPUT");
        payment = await tx.payment.create({
          data: {
            id: input.key,
            merchantId,
            amount: input.amount,
            paidOn: new Date(input.paidOn),
            coveredFrom: new Date(start),
            coveredTo: new Date(end),
            price: sub.price,
            plan: sub.plan,
            method: input.method,
            reference: input.reference,
            note: input.note,
            previous: before,
            requestHash: hash,
            revision,
          },
        });
      }
    }
    await tx.subscription.update({
      where,
      data: {
        ...after,
        starts: new Date(after.starts),
        ends: after.ends ? new Date(after.ends) : null,
        revision,
        rightsRevision,
      },
    });
    await audit(tx, actor, kind, merchantId, reason, {
      before,
      after,
      revision,
      payment: payment ? { id: payment.id, amount: payment.amount, reverses: payment.reverses } : null,
    });
    return { ok: true, id: payment?.id };
  });
}
