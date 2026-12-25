import type { Database } from "../../server/database";
import { AccessError } from "../merchants/errors";
import { firstNameInput, type PublicProfile } from "../merchants/profile";
import type { Offer } from "../programs/input";
import { digest, lookupCode, signedQr, token } from "./crypto";
import { progress } from "./progress";

type Opened = { cardId: string; programId: string };
type CardRow = Offer & { profile: PublicProfile; firstName: string | null; memberId: string;
  cardId: string; merchantId: string; qrVersion: number; lookupCode: string; balance: number;
};

export async function offer(db: Database, slug: string) {
  const [row] = await db.$queryRaw<{data: Offer}[]>`SELECT data FROM public.enriched_offer(${slug}) AS data`;
  return row?.data;
}

export async function issueCard(db: Database, slug: string, firstName = "") {
  const name = firstNameInput.safeParse(firstName);
  if (!name.success) throw new AccessError("INVALID_INPUT");
  const recovery = token();
  const session = token();
  return db.$transaction(async tx => {
    const [row] = await tx.$queryRaw<Opened[]>`
      SELECT * FROM public.issue_card(${slug},${digest(recovery)},${lookupCode()},${digest(session)})
    `;
    if (!row) throw new AccessError("NOT_FOUND");
    if (name.data) {
      const [saved] = await tx.$queryRaw<{ok:boolean}[]>`SELECT public.card_name(${row.cardId}::uuid,${digest(session)},${name.data}) AS ok`;
      if (!saved?.ok) throw new AccessError("SESSION_INVALID");
    }
    return { ...row, session, recovery };
  });
}

export async function recoverCard(db: Database, secret: string) {
  const session = token();
  const [row] = await db.$queryRaw<Opened[]>`
    SELECT * FROM public.recover_card(${digest(secret)},${digest(session)})
  `;
  if (!row) throw new AccessError("RECOVERY_INVALID");
  return { ...row, session };
}

export async function webCard(db: Database, id: string, session: string, key: string) {
  const [record] = await db.$queryRaw<{data:CardRow}[]>`
    SELECT data FROM public.enriched_web(${id}::uuid,${digest(session)}) AS data
  `;
  const row = record?.data;
  if (!row) throw new AccessError("SESSION_INVALID");
  const { merchantId, qrVersion, ...data } = row;
  return {
    ...data, ...progress(data.balance, data.threshold),
    qr: signedQr({ cardId: id, merchantId, qrVersion }, key),
  };
}

export type WebCard = Awaited<ReturnType<typeof webCard>>;
