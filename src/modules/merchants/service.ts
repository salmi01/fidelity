import { randomBytes } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import type { Database } from "../../server/database";
import { AccessError } from "./errors";
import type { CreateMerchantInput } from "./input";

export function asActor<T>(db: Database, actor: string, work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return db.$transaction(async (tx) => {
    // true limite l'identité à cette transaction, même avec un pool de connexions.
    await tx.$queryRaw`SELECT set_config('dima.actor', ${actor}, true)`;
    const [access] = await tx.$queryRaw<{ok:boolean}[]>`SELECT public.actor_allowed() AS ok`;
    if (!access?.ok) throw new AccessError("ACCOUNT_SUSPENDED");
    return work(tx);
  });
}

const selection = {
  role: true,
  merchant: { select: { id: true, name: true, slug: true, timezone: true } },
} as const;

const activeScope = (actor: string) => ({
  clerkUserId: actor, active: true, merchant: { status: "ACTIVE" as const },
});

export function listMerchants(db: Database, actor: string, after?: string, includeSuspended = false) {
  return asActor(db, actor, async (tx) => {
    const pageSize = 20;
    const rows = await tx.membership.findMany({
      where: { ...(includeSuspended ? { clerkUserId:actor, active:true } : activeScope(actor)), merchantId: after ? { gt: after } : undefined },
      orderBy: { merchantId: "asc" },
      take: pageSize + 1,
      select: selection,
    });
    const pilot = await tx.pilotAccess.findUnique({
      where: { clerkUserId: actor }, select: { enabled: true },
    });
    const [room] = await tx.$queryRaw<{ok:boolean}[]>`SELECT public.creation_room() AS ok`;
    return {
      merchants: rows.slice(0, pageSize).map(({ role, merchant }) => ({ ...merchant, role })),
      next: rows.length > pageSize ? rows[pageSize - 1]?.merchant.id : undefined,
      canCreate: pilot?.enabled === true && !!room?.ok, atLimit: !!pilot?.enabled && !room?.ok,
    };
  });
}

export function readMerchant(db: Database, actor: string, id: string, required?: "OWNER", includeSuspended = false) {
  return asActor(db, actor, async (tx) => {
    const row = await tx.membership.findFirst({
      where: { ...(includeSuspended ? { clerkUserId:actor, active:true } : activeScope(actor)), merchantId: id },
      select: selection,
    });
    if (!row) throw new AccessError("NOT_FOUND");
    if (required && row.role !== required) throw new AccessError("FORBIDDEN");
    return { ...row.merchant, role: row.role };
  });
}

type OpenResult = { result: "CREATED"; merchant_id: string } |
  { result: "SLUG_TAKEN" | "PILOT_REQUIRED" | "QUOTA_REACHED" | "FORBIDDEN"; merchant_id: null };

export function createMerchant(db: Database, actor: string, input: CreateMerchantInput) {
  const slug = input.slug ?? randomBytes(12).toString("hex");
  return asActor(db, actor, async (tx) => {
    const [row] = await tx.$queryRaw<OpenResult[]>`
      SELECT result, merchant_id FROM public.open_merchant(${input.name}, ${slug}, ${input.timezone})
    `;
    if (!row) throw new AccessError("UNEXPECTED");
    if (row.result !== "CREATED") throw new AccessError(row.result);
    return { id: row.merchant_id, name: input.name, slug, timezone: input.timezone, role: "OWNER" as const };
  });
}
