import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { AccessError } from "@/modules/merchants/errors";

export const secretSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const slugSchema = z.string().min(3).max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const name = (id: string) => "__Secure-dima-" + id;

export async function setSession(id: string, value: string) {
  (await cookies()).set(name(id), value, {
    path: "/api/cards/" + id, httpOnly: true, secure: true, sameSite: "lax", maxAge: 90 * 86400,
  });
}

export async function sessionFor(id: string) {
  const session = secretSchema.safeParse((await cookies()).get(name(id))?.value);
  if (!session.success) throw new AccessError("SESSION_INVALID");
  return session.data;
}
