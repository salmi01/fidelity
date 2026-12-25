import type { Prisma } from "../../generated/prisma/client";
import type { Database } from "../../server/database";
import { asActor } from "../merchants/service";
import { AccessError } from "../merchants/errors";
import { confirmation, programPatch, type Program, type SyncState } from "./input";
import { normalizeLogo } from "./logo";

const select = {
  id: true,
  title: true, color: true, threshold: true, rewardLabel: true, status: true,
  revision: true, sector: true, icon: true, logoId: true,
} as const;

async function memberProgram(tx: Prisma.TransactionClient, actor: string, merchantId: string) {
  const member = await tx.membership.findFirst({
    where: { merchantId, clerkUserId: actor, active: true, merchant: { status: "ACTIVE" } },
    select: { role: true, merchant: { select: { name: true, cardProfile: true, program: { select } } } },
  });
  if (!member?.merchant.program) throw new AccessError("NOT_FOUND");
  const program = member.merchant.program;
  let sync: SyncState = "DISABLED";
  if (process.env.GOOGLE_WALLET_ENABLED === "true" && program.status === "ACTIVE") {
    const [result] = await tx.$queryRaw<{state: SyncState}[]>`SELECT public.design_state(${merchantId}::uuid) AS state`;
    sync = result?.state ?? "PENDING";
  }
  // Les deux identifiants sont contraints par les listes SQL et Zod.
  return { role: member.role, program: { ...program, ...(member.role === "OWNER" && {profile: member.merchant.cardProfile}), merchantName: member.merchant.name, sync } as Program };
}

export function readProgram(db: Database, actor: string, merchantId: string): Promise<Program> {
  return asActor(db, actor, async tx => {
    const { program } = await memberProgram(tx, actor, merchantId);
    const [rights] = await tx.$queryRaw<{ok: boolean}[]>`SELECT public.shop_writable(${merchantId}::uuid) AS ok`;
    if (!rights?.ok) throw new AccessError("SHOP_RESTRICTED");
    return program;
  });
}

export function draftLogo(db: Database, actor: string, merchantId: string) {
  return asActor(db, actor, async tx => {
    const { role, program } = await memberProgram(tx, actor, merchantId);
    if (role !== "OWNER" || !program.logoId || program.status !== "DRAFT") return null;
    const [row] = await tx.$queryRaw<{png: Uint8Array | null}[]>`SELECT public.program_logo(${program.logoId}::uuid) AS png`;
    return row?.png;
  });
}

type Change = { kind: "edit"; fields: typeof programPatch._input } |
  { kind: "activate"; fields: typeof confirmation._input };

export async function changeProgram(db: Database, actor: string, merchantId: string, change: Change) {
  const parsed = change.kind === "edit" ? programPatch.safeParse(change.fields) : confirmation.safeParse(change.fields);
  if (!parsed.success) throw new AccessError("INVALID_INPUT");
  const fields = parsed.data;
  const upload = "logo" in fields ? fields.logo : undefined;
  // Vérifier l'accès avant le traitement de l'image, hors verrou. Le revérifier à l'écriture.
  async function owner(tx: Prisma.TransactionClient) {
    const { role, program } = await memberProgram(tx, actor, merchantId);
    if (role !== "OWNER") throw new AccessError("FORBIDDEN");
    if (program.revision !== fields.revision) throw new AccessError("PROGRAM_CHANGED");
    if (program.status === "ACTIVE" &&
      (change.kind === "activate" || "threshold" in fields || "rewardLabel" in fields)) {
      throw new AccessError("PROGRAM_LOCKED");
    }
    return program;
  }
  async function access(tx: Prisma.TransactionClient, name: string | null) {
    const [result] = await tx.$queryRaw<{ok: boolean}[]>`
      SELECT public.design_access(${merchantId}::uuid,${name}::text) AS ok`;
    if (!result?.ok) throw new AccessError("SHOP_RESTRICTED");
  }
  if (upload !== undefined) {
    await asActor(db, actor, async tx => { await owner(tx); await access(tx, null); });
  }
  const png = upload !== undefined ? await normalizeLogo(upload) : null;
  return asActor(db, actor, async tx => {
    const program = await owner(tx);
    const activating = change.kind === "activate";
    const name = "merchantName" in fields ? fields.merchantName : undefined;
    await access(tx, name && name !== program.merchantName ? name : null);
    let logoId = fields.logoId;
    if (!activating && logoId && logoId !== program.logoId) throw new AccessError("INVALID_LOGO");
    if (png) {
      logoId = crypto.randomUUID();
      await tx.$executeRaw`INSERT INTO public.program_logos(id,merchant_id,png)
        VALUES(${logoId}::uuid,${merchantId}::uuid,${png})`;
    }
    // Un changement du seul nom doit aussi réserver et incrémenter la révision.
    const patch = { title: fields.title ?? program.title, color: fields.color, threshold: fields.threshold,
      rewardLabel: fields.rewardLabel, sector: fields.sector, icon: fields.icon, logoId };
    const result = await tx.program.updateMany({
      where: { merchantId, status: program.status, revision: fields.revision, ...(activating ? patch : {}) },
      data: activating ? { status: "ACTIVE", activatedAt: new Date() } : patch,
    });
    if (result.count !== 1) throw new AccessError("PROGRAM_CHANGED");
    if (program.logoId && program.logoId !== logoId && logoId !== undefined) {
      await tx.$queryRaw`SELECT public.clean_logos()`;
    }
    return (await memberProgram(tx, actor, merchantId)).program;
  });
}
