import type { Prisma } from "../../generated/prisma/client";
import type { Database } from "../../server/database";
import { asActor } from "../merchants/service";
import { AccessError } from "../merchants/errors";
import { programFields, type ProgramFields, type Program } from "./input";

const select = { title: true, color: true, threshold: true, rewardLabel: true, status: true } as const;

async function memberProgram(tx: Prisma.TransactionClient, actor: string, merchantId: string) {
  const member = await tx.membership.findFirst({
    where: { merchantId, clerkUserId: actor, active: true, merchant: { status: "ACTIVE" } },
    select: { role: true, merchant: { select: { program: { select } } } },
  });
  if (!member?.merchant.program) throw new AccessError("NOT_FOUND");
  return { role: member.role, program: member.merchant.program };
}

export function readProgram(db: Database, actor: string, merchantId: string): Promise<Program> {
  return asActor(db, actor, async (tx) => (await memberProgram(tx, actor, merchantId)).program);
}

type Change = { kind: "edit"; fields: Partial<ProgramFields> } | { kind: "activate"; fields: ProgramFields };

export function changeProgram(db: Database, actor: string, merchantId: string, change: Change) {
  return asActor(db, actor, async (tx) => {
    const { role, program } = await memberProgram(tx, actor, merchantId);
    if (role !== "OWNER") throw new AccessError("FORBIDDEN");
    const { fields } = change;
    if (program.status === "ACTIVE" &&
        (change.kind === "activate" || "threshold" in fields || "rewardLabel" in fields)) {
      throw new AccessError("PROGRAM_LOCKED");
    }
    if (change.kind === "activate" && !programFields.safeParse({
      title: program.title, color: program.color, threshold: program.threshold, rewardLabel: program.rewardLabel,
    }).success) throw new AccessError("INVALID_INPUT");

    // Confirmer uniquement les règles effectivement prévisualisées, même si
    // un second onglet modifie le brouillon entre la lecture et la validation.
    const result = await tx.program.updateMany({
      where: {
        merchantId, status: program.status,
        ...(change.kind === "activate" ? change.fields : {}),
      },
      data: change.kind === "activate" ? { status: "ACTIVE", activatedAt: new Date() } : fields,
    });
    if (result.count !== 1) throw new AccessError("PROGRAM_CHANGED");
    return tx.program.findUniqueOrThrow({ where: { merchantId }, select });
  });
}
