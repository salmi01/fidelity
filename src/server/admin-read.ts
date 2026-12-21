import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { localDay, shift } from "@/modules/admin/calendar";
import type { Context } from "@/modules/admin/mutations";
import type { Query } from "@/modules/admin/input";
import { directory, registered } from "./admin";
import { period } from "@/modules/admin/calendar";
import { metrics } from "@/modules/admin/metrics";
import { AccessError } from "@/modules/merchants/errors";

export const size = 20;
export async function loadAdmin({ db }: Context, q: Query) {
  const skip = (q.page - 1) * size;
  const page = { skip, take: size };
  switch (q.section) {
    case "subscriptions": {
      const today = localDay(),
        now = new Date(today);
      const notExpired = { OR: [{ ends: null }, { ends: { gte: now } }] };
      const filters: Prisma.SubscriptionWhereInput[] = [];
      if (q.state === "Suspendu") filters.push({ suspended: true });
      if (q.state === "Expiré")
        filters.push({ suspended: false, OR: [{ ends: { lt: now } }, { starts: { gt: now } }] });
      if (q.state === "Actif" || q.state === "Essai")
        filters.push({ suspended: false, starts: { lte: now }, ...notExpired, trial: q.state === "Essai" });
      if (q.due)
        filters.push({ ends: q.due === "past" ? { lt: now } : { gte: now, lte: new Date(shift(today, 7)) } });
      const where = {
        merchantId: q.shop,
        plan: q.plan,
        merchant: { name: { contains: q.q, mode: "insensitive" as const } },
        AND: filters,
      };
      const rows = await db.subscription.findMany({
        ...page,
        where,
        orderBy: [{ ends: "asc" }, { merchantId: "asc" }],
        include: {
          merchant: {
            include: {
              payments: {
                where: { reverses: null, correction: null },
                select: { amount: true, paidOn: true },
                orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
                take: 1,
              },
            },
          },
        },
      });
      return { kind: "subscriptions" as const, rows, total: await db.subscription.count({ where }), today };
    }
    case "payments": {
      if (q.from && q.to && q.from > q.to) throw new AccessError("INVALID_INPUT");
      const where = {
        merchantId: q.shop,
        method: q.method,
        merchant: { name: { contains: q.q, mode: "insensitive" as const } },
        paidOn: { gte: q.from ? new Date(q.from) : undefined, lte: q.to ? new Date(q.to) : undefined },
      };
      const [rows, sum] = await db.$transaction(
        [
          db.payment.findMany({
            omit: { requestHash: true },
            ...page,
            where,
            orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
            include: { merchant: { include: { subscription: true } }, correction: { select: { id: true } } },
          }),
          db.payment.aggregate({ where, _count: true, _sum: { amount: true } }),
        ],
        { isolationLevel: "RepeatableRead" },
      );
      return {
        kind: "payments" as const,
        rows,
        total: sum._count,
        net: sum._sum.amount ?? 0,
        today: localDay(),
      };
    }
    case "users": {
      const { people, totalCount } = await directory(skip, size, q.q);
      const ids = people.map((p) => p.id);
      const [limits, access, members, decisions] = await Promise.all([
        db.platformUser.findMany({ where: { userId: { in: ids } } }),
        db.pilotAccess.findMany({ where: { clerkUserId: { in: ids } } }),
        db.membership.findMany({
          where: { clerkUserId: { in: ids }, active: true },
          include: { merchant: true },
        }),
        db.platformAudit.findMany({
          where: { target: { in: ids }, action: "pilot" },
          distinct: ["target"],
          orderBy: { createdAt: "desc" },
          select: { target: true, reason: true },
        }),
      ]);
      return {
        kind: "users" as const,
        total: totalCount,
        rows: people.map((p) => ({
          ...p,
          lastPilot: decisions.find((x) => x.target === p.id),
          limit: limits.find((x) => x.userId === p.id),
          pilot: access.find((x) => x.clerkUserId === p.id)?.enabled,
          memberships: members.filter((x) => x.clerkUserId === p.id),
        })),
      };
    }
    case "shops": {
      if (q.shop) {
        const shop = await db.merchant.findUnique({
          where: { id: q.shop },
          include: {
            program: true,
            subscription: true,
            memberships: { where: { active: true }, orderBy: { role: "asc" } },
            notes: { orderBy: { createdAt: "desc" } },
          },
        });
        if (!shop) throw new AccessError("NOT_FOUND");
        const [stats] = await db.$queryRaw<
          { visits: number; rewards: number; cards: number; last: Date | null }[]
        >`
          SELECT count(*) FILTER(WHERE kind='EARN')::int visits,count(*) FILTER(WHERE kind='REDEEM')::int rewards,
          max(created_at) AS last,(SELECT count(*)::int FROM cards WHERE merchant_id=${shop.id}::uuid) cards
          FROM operations o WHERE merchant_id=${shop.id}::uuid AND kind<>'REVERSE'
          AND NOT EXISTS(SELECT FROM operations r WHERE r.reverses_id=o.id)`;
        const restrictions = await db.platformUser.findMany({
          where: { userId: { in: shop.memberships.map((x) => x.clerkUserId) }, suspended: true },
        });
        const latest = await db.platformAudit.findFirst({
          where: { target: shop.id, action: "shop" },
          orderBy: { createdAt: "desc" },
        });
        const activity = await db.operation.findMany({
          where: { merchantId: shop.id },
          select: { id: true, kind: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        });
        return { kind: "detail" as const, shop, stats, latest, restrictions, activity };
      }
      const where = {
        status: q.status || undefined,
        OR: [
          { name: { contains: q.q, mode: "insensitive" as const } },
          { slug: { contains: q.q } },
          { memberships: { some: { role: "OWNER" as const, clerkUserId: { contains: q.q } } } },
        ],
      };
      return {
        kind: "shops" as const,
        total: await db.merchant.count({ where }),
        rows: await db.merchant.findMany({
          ...page,
          where,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          include: { memberships: { where: { role: "OWNER", active: true } } },
        }),
      };
    }
    case "history": {
      const where = { target: { contains: q.q }, actor: q.actor, action: q.action };
      return {
        kind: "history" as const,
        total: await db.platformAudit.count({ where }),
        rows: await db.platformAudit.findMany({
          ...page,
          where,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        }),
      };
    }
    case "dashboard": {
      const range = period(q.range, q.from, q.to);
      if (!range) throw new AccessError("INVALID_INPUT");
      return {
        kind: "dashboard" as const,
        ...range,
        ...(await metrics(db, range.from, range.to, await registered())),
      };
    }
  }
}
