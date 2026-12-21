import "server-only";
import { db } from "./db";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AccessError } from "../modules/merchants/errors";

export async function apiActor() {
  const { userId } = await auth({ acceptsToken: "session_token" });
  if (!userId) throw new AccessError("UNAUTHENTICATED");
  return userId;
}

export async function pageActor() {
  const { userId } = await auth({ acceptsToken: "session_token" });
  if (!userId) redirect("/sign-in");
  const [row] = await db().$queryRaw<{ok:boolean}[]>`SELECT public.actor_allowed() AS ok FROM (SELECT set_config('dima.actor',${userId},true)) s`;
  if (!row?.ok) redirect("/restricted");
  return userId;
}
