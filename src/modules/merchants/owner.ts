import type { Prisma } from "../../generated/prisma/client";
import type { Database } from "../../server/database";
import { asActor } from "./service";
import { AccessError } from "./errors";

export function asOwner<T>(db: Database, actor: string, merchantId: string,
  work: (tx: Prisma.TransactionClient, timezone: string) => Promise<T>, history = false) {
  return asActor(db, actor, async tx => {
    const member = await tx.membership.findFirst({
      where: { merchantId, clerkUserId: actor, active: true, merchant: history ? undefined : { status: "ACTIVE" } },
      select: { role: true, merchant: { select: { timezone: true } } },
    });
    if (!member) throw new AccessError("NOT_FOUND");
    if (member.role !== "OWNER") throw new AccessError("FORBIDDEN");
    return work(tx, member.merchant.timezone);
  });
}
