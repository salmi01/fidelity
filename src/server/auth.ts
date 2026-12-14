import "server-only";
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
  return userId;
}
