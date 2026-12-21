import type { Prisma } from "../../generated/prisma/client";
import type { Database } from "../../server/database";
import { AccessError } from "./errors";
import { asOwner } from "./owner";

type Bounds = { day: string; today: string; start: Date; end: Date };
type Tx = Prisma.TransactionClient;
type Totals = { cards: number; visits: number; rewards: number };
type Card = { id: string; suffix: string; createdAt: Date; blocked: boolean };
type Movement = { id: string; cardId: string; kind: "EARN" | "REDEEM" | "REVERSE"; delta: number;
  createdAt: Date; suffix: string; blocked: boolean; corrected: boolean };

async function bounds(tx: Tx, zone: string, date?: string) {
  // Deux minuits civils indépendants, y compris lors des changements d'heure.
  const [period] = await tx.$queryRaw<Bounds[]>`
    WITH local_day AS (SELECT (now() AT TIME ZONE ${zone})::date AS today),
    selected AS (SELECT today,coalesce(${date ?? null}::date,today) AS d FROM local_day)
    SELECT to_char(today,'YYYY-MM-DD') AS today, to_char(d,'YYYY-MM-DD') AS day,
      d::timestamp AT TIME ZONE ${zone} AS start,
      (d+1)::timestamp AT TIME ZONE ${zone} AS "end" FROM selected`;
  if (!period || period.day > period.today) throw new AccessError("INVALID_INPUT");
  return period;
}

function page<T extends { id: string; createdAt: Date }>(rows: T[]) {
  return { items: rows.slice(0, 10).map(row => ({ ...row, createdAt: row.createdAt.toISOString() })),
    after: rows.length > 10 ? rows[9]?.id : undefined };
}

async function totals(tx: Tx, shop: string, { start, end }: Bounds) {
  const [result] = await tx.$queryRaw<Totals[]>`
    SELECT (SELECT count(*)::int FROM public.owner_cards c WHERE c.merchant_id=${shop}::uuid
      AND c.created_at>=${start} AND c.created_at<${end}) AS cards,
      (count(*) FILTER (WHERE o.kind='EARN'))::int AS visits,
      (count(*) FILTER (WHERE o.kind='REDEEM'))::int AS rewards
    FROM operations o WHERE o.merchant_id=${shop}::uuid AND o.created_at>=${start} AND o.created_at<${end}
      AND NOT EXISTS (SELECT 1 FROM operations r WHERE r.merchant_id=o.merchant_id AND r.reverses_id=o.id)`;
  if (!result) throw new AccessError("UNEXPECTED");
  return result;
}

async function cards(tx: Tx, shop: string, { start, end }: Bounds, after?: string) {
  return page(await tx.$queryRaw<Card[]>`
    SELECT c.id,c.suffix,c.created_at AS "createdAt",c.status='BLOCKED' AS blocked
    FROM public.owner_cards c WHERE c.merchant_id=${shop}::uuid AND c.created_at>=${start} AND c.created_at<${end}
      AND (${after ?? null}::uuid IS NULL OR (c.created_at,c.id) <
        (SELECT a.created_at,a.id FROM public.owner_cards a WHERE a.merchant_id=c.merchant_id AND a.id=${after ?? null}::uuid))
    ORDER BY c.created_at DESC,c.id DESC LIMIT 11`);
}

async function movements(tx: Tx, shop: string, { start, end }: Bounds, after?: string) {
  return page(await tx.$queryRaw<Movement[]>`
    SELECT o.id,o.card_id AS "cardId",o.kind::text,o.delta,o.created_at AS "createdAt",c.suffix,
      c.status='BLOCKED' AS blocked,
      EXISTS (SELECT 1 FROM operations r WHERE r.merchant_id=o.merchant_id AND r.reverses_id=o.id) AS corrected
    FROM operations o JOIN public.owner_cards c ON (c.merchant_id,c.id)=(o.merchant_id,o.card_id)
    WHERE o.merchant_id=${shop}::uuid AND o.created_at>=${start} AND o.created_at<${end}
      AND (${after ?? null}::uuid IS NULL OR (o.created_at,o.id) <
        (SELECT a.created_at,a.id FROM operations a WHERE a.merchant_id=o.merchant_id AND a.id=${after ?? null}::uuid))
    ORDER BY o.created_at DESC,o.id DESC LIMIT 11`);
}

type Filter = { day?: string; after?: string };

export function report(db: Database, actor: string, shop: string, filter: Filter = {}) {
  return asOwner(db, actor, shop, async (tx, timezone) => {
    const period = await bounds(tx, timezone, filter.day);
    return { day: period.day, today: period.today, timezone, ...await totals(tx, shop, period),
      issued: await cards(tx, shop, period, filter.after) };
  }, true);
}

export function activity(db: Database, actor: string, shop: string, filter: Filter = {}) {
  return asOwner(db, actor, shop, async (tx, timezone) => {
    const period = await bounds(tx, timezone, filter.day);
    return { day: period.day, ...await movements(tx, shop, period, filter.after) };
  }, true);
}
export type Report = Awaited<ReturnType<typeof report>>;
export type Activity = Awaited<ReturnType<typeof activity>>;
