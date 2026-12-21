import "server-only";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { authorized } from "@/modules/admin/input";
import { AccessError } from "@/modules/merchants/errors";
import { openDatabase, type Database } from "./database";

let database: Database | undefined;
export async function platform() {
  const { userId } = await auth({ acceptsToken: "session_token" });
  if (!userId) throw new AccessError("UNAUTHENTICATED");
  if (!authorized(process.env.ADMIN_CLERK_IDS, userId))
    throw new AccessError("FORBIDDEN");
  const url = process.env.ADMIN_DATABASE_URL;
  if (!url || new URL(url).username !== "dima_platform") throw new Error("ADMIN_CONFIGURATION");
  database ??= openDatabase(url);
  const account = await database.platformUser.findUnique({ where: { userId } });
  if (account?.suspended) throw new AccessError("FORBIDDEN");
  return { db: database, actor: userId };
}

export async function directory(offset: number, limit: number, query?: string, ids?: string[]) {
  const client = await clerkClient();
  const { data, totalCount } = await client.users.getUserList({
    offset,
    limit,
    query: query?.startsWith("user_") ? undefined : query || undefined,
    userId: ids ?? (query?.startsWith("user_") ? [query] : undefined),
    orderBy: "-created_at",
  });
  return {
    totalCount,
    people: data.map((u) => ({
      id: u.id,
      name: [u.firstName, u.lastName].filter(Boolean).join(" "),
      email: u.primaryEmailAddress?.emailAddress,
      phone: u.primaryPhoneNumber?.phoneNumber,
      since: u.createdAt,
      last: u.lastSignInAt,
      state: u.banned ? "Banni" : u.locked ? "Verrouillé" : "Inscrit",
    })),
  };
}
export async function registered() {
  const records = new Map<string, number>();
  let total = 0;
  do {
    const { people, totalCount } = await directory(records.size, 100);
    total = totalCount;
    const before = records.size;
    for (const p of people) records.set(p.id, p.since);
    if (records.size - before !== people.length || (!people.length && total > before))
      throw Error("CLERK_PAGE");
  } while (records.size < total);
  if (records.size !== total) throw Error("CLERK_PAGE");
  return records;
}
