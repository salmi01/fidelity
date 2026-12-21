import type { Database } from "../../server/database";
import { localDay, shift } from "./calendar";

export async function metrics(db: Database, from: string, to: string, registered: Map<string, number>) {
  const [status, owners, pilots, blocked, daily, ranking, inactive] = await Promise.all([
    db.merchant.groupBy({ by: ["status"], _count: true }),
    db.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT x.clerk_user_id AS id FROM memberships x JOIN merchants m ON m.id=x.merchant_id
      LEFT JOIN platform_users u ON u.user_id=x.clerk_user_id
      WHERE x.role='OWNER' AND x.active AND m.status='ACTIVE' AND u.suspended IS NOT TRUE`,
    db.pilotAccess.findMany({ select: { clerkUserId: true } }),
    db.platformUser.findMany({ where: { suspended: true }, select: { userId: true } }),
    db.$queryRaw<{ d: string; cards: number; visits: number; rewards: number }[]>`
      WITH limits AS (SELECT ${from}::date::timestamp AT TIME ZONE 'Africa/Casablanca' AS lo,
        (${to}::date+1)::timestamp AT TIME ZONE 'Africa/Casablanca' AS hi),
      events AS (
        SELECT created_at,'CARD' AS kind FROM cards,limits WHERE created_at>=lo AND created_at<hi
        UNION ALL
        SELECT o.created_at,o.kind::text FROM operations o,limits WHERE o.created_at>=lo AND o.created_at<hi
        AND o.kind IN ('EARN','REDEEM') AND NOT EXISTS(SELECT FROM operations r WHERE r.reverses_id=o.id))
      SELECT to_char(created_at AT TIME ZONE 'Africa/Casablanca','YYYY-MM-DD') d,
      count(*) FILTER(WHERE kind='CARD')::int cards,count(*) FILTER(WHERE kind='EARN')::int visits,
      count(*) FILTER(WHERE kind='REDEEM')::int rewards FROM events GROUP BY 1`,
    db.$queryRaw<{ id: string; name: string; visits: number }[]>`
      SELECT m.id,m.name,count(*)::int visits FROM operations o JOIN merchants m ON m.id=o.merchant_id
      WHERE o.kind='EARN' AND o.created_at>=${from}::date::timestamp AT TIME ZONE 'Africa/Casablanca'
      AND o.created_at<(${to}::date+1)::timestamp AT TIME ZONE 'Africa/Casablanca'
      AND NOT EXISTS(SELECT FROM operations r WHERE r.reverses_id=o.id)
      GROUP BY m.id ORDER BY visits DESC,m.id LIMIT 10`,
    db.$queryRaw<{ id: string; name: string }[]>`
      WITH cutoff AS (SELECT ((now() AT TIME ZONE 'Africa/Casablanca')-interval '30 days') AT TIME ZONE 'Africa/Casablanca' AS t)
      SELECT m.id,m.name FROM merchants m,cutoff WHERE m.created_at<=t AND NOT EXISTS(
      SELECT FROM operations o WHERE o.merchant_id=m.id AND o.kind='EARN' AND o.created_at>=t
      AND NOT EXISTS(SELECT FROM operations r WHERE r.reverses_id=o.id)) ORDER BY m.name,m.id`,
  ]);
  const known = new Set([...pilots.map((x) => x.clerkUserId), ...blocked.map((x) => x.userId)]);
  const dates = new Map<string, number>();
  let pending = 0;
  for (const [id, time] of registered) {
    if (!known.has(id)) pending++;
    const date = localDay(new Date(time));
    dates.set(date, 1 + (dates.get(date) ?? 0));
  }
  const series = [];
  for (let d = from; d <= to; d = shift(d, 1)) {
    const item = daily.find((x) => x.d === d) ?? { d, cards: 0, visits: 0, rewards: 0 };
    series.push({ ...item, signups: dates.get(d) ?? 0 });
  }
  return {
    series,
    ranking,
    inactive,
    accounts: registered.size,
    pending,
    owners: owners.filter((x) => registered.has(x.id)).length,
    active: status.find((x) => x.status === "ACTIVE")?._count ?? 0,
    suspended: status.find((x) => x.status === "SUSPENDED")?._count ?? 0,
  };
}
