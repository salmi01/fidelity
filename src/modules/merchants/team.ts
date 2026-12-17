import type { Database } from "../../server/database";
import { token, digest } from "../cards/crypto";
import { asActor } from "./service";
import { asOwner } from "./owner";
import { AccessError } from "./errors";

export function readTeam(db: Database, actor: string, shop: string, staffAfter?: string, inviteAfter?: string) {
  return asOwner(db, actor, shop, async tx => {
    const staff = await tx.$queryRaw<{ id: string; clerkUserId: string }[]>`
      SELECT * FROM public.team_members(${shop}::uuid,${staffAfter ?? null}::uuid) ORDER BY id`;
    const links = await tx.$queryRaw<{ id: string; expiresAt: Date }[]>`
      SELECT id,expires_at AS "expiresAt" FROM invitations
      WHERE merchant_id=${shop}::uuid AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now()
        AND (${inviteAfter ?? null}::uuid IS NULL OR id>${inviteAfter ?? null}::uuid)
      ORDER BY id LIMIT 11`;
    return {
      staff: staff.slice(0, 10), staffAfter: staff.length > 10 ? staff[9]?.id : undefined,
      links: links.slice(0, 10).map(link => ({ ...link, expiresAt: link.expiresAt.toISOString() })),
      inviteAfter: links.length > 10 ? links[9]?.id : undefined,
    };
  });
}
export type Team = Awaited<ReturnType<typeof readTeam>>;

export function createInvitation(db: Database, actor: string, shop: string) {
  return asOwner(db, actor, shop, async tx => {
    const secret = token();
    const [row] = await tx.$queryRaw<{ id: string; expiresAt: Date }[]>`
      INSERT INTO invitations(merchant_id,created_by,token_hash)
      VALUES (${shop}::uuid,${actor},${digest(secret)}) RETURNING id,expires_at AS "expiresAt"`;
    if (!row) throw new AccessError("UNEXPECTED");
    return { ...row, token: secret };
  });
}

export function revoke(db: Database, actor: string, shop: string, target: string, kind: "staff" | "invitations") {
  return asOwner(db, actor, shop, async tx => {
    if (kind === "staff") {
      const [row] = await tx.$queryRaw<{ ok: boolean }[]>`
        SELECT public.revoke_staff(${shop}::uuid,${target}::uuid) AS ok`;
      if (!row?.ok) throw new AccessError("NOT_FOUND");
    } else {
      const count = await tx.$executeRaw`
        UPDATE invitations SET revoked_at=clock_timestamp()
        WHERE merchant_id=${shop}::uuid AND id=${target}::uuid AND revoked_at IS NULL
          AND consumed_at IS NULL AND expires_at>clock_timestamp()`;
      if (!count) throw new AccessError("INVITE_INVALID");
    }
    return { revoked: true };
  });
}

export function useInvitation(db: Database, actor: string, secret: string, accept: boolean) {
  return asActor(db, actor, async tx => {
    type Row = { merchantId: string; name: string; result: "OK" | "ALREADY_MEMBER" | "INVITE_INVALID" };
    const [row] = await tx.$queryRaw<Row[]>`SELECT * FROM public.use_invite(${digest(secret)},${accept})`;
    if (!row) throw new AccessError("INVITE_INVALID");
    if (row.result !== "OK") throw new AccessError(row.result);
    return { merchantId: row.merchantId, name: row.name };
  });
}

export function blockCard(db: Database, actor: string, shop: string, card: string, reason: string) {
  return asOwner(db, actor, shop, async tx => {
    const [row] = await tx.$queryRaw<{ ok: boolean }[]>`
      SELECT public.block_card(${shop}::uuid,${card}::uuid,${reason}) AS ok`;
    if (!row?.ok) throw new AccessError("NOT_FOUND");
    return { blocked: true };
  });
}
