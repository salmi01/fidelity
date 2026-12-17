import type { Database } from "../../server/database";
import { AccessError } from "../merchants/errors";
import type { Offer } from "../programs/input";
import { digest, lookupCode, signedQr, token } from "./crypto";
import { progress } from "./progress";

type Opened = { cardId: string; programId: string };
type CardRow = Offer & {
  cardId: string; merchantId: string; qrVersion: number; lookupCode: string; balance: number;
};

export async function offer(db: Database, slug: string) {
  const [row] = await db.$queryRaw<Offer[]>`SELECT * FROM public.join_offer(${slug})`;
  return row;
}

export async function issueCard(db: Database, slug: string) {
  const recovery = token();
  const session = token();
  const [row] = await db.$queryRaw<Opened[]>`
    SELECT * FROM public.issue_card(${slug},${digest(recovery)},${lookupCode()},${digest(session)})
  `;
  if (!row) throw new AccessError("NOT_FOUND");
  return { ...row, session, recovery };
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
  const [row] = await db.$queryRaw<CardRow[]>`
    SELECT * FROM public.read_web_card(${id}::uuid,${digest(session)})
  `;
  if (!row) throw new AccessError("SESSION_INVALID");
  const { merchantId, qrVersion, ...data } = row;
  return {
    ...data, ...progress(data.balance, data.threshold),
    qr: signedQr({ cardId: id, merchantId, qrVersion }, key),
  };
}

export type WebCard = Awaited<ReturnType<typeof webCard>>;
