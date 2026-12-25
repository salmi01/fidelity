import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { AccessError } from "@/modules/merchants/errors";
import { db } from "./db";
import { runtimeSettings } from "./env";

export function rateBucket(request: Request, action: string, actor = "") {
  // Ignorer les en-têtes IP libres. En local la limite est partagée.
  const ip = process.env.NETLIFY === "true" ? request.headers.get("x-nf-client-connection-ip") : null;
  const source = ip && isIP(ip) ? ip : "local";
  return createHmac("sha256", Buffer.from(runtimeSettings().RATE_LIMIT_KEY, "hex"))
    .update(action + ":" + (actor || source)).digest("hex");
}

export async function limit(request: Request, action: "name" | "join" | "recover" | "scan" | "invite" | "apple" | "passkit" | "wallet" | "logo", actor = "") {
  const bucket = rateBucket(request, action, actor);
  const [row] = await db().$queryRaw<{ total: number }[]>`SELECT public.count_attempt(${bucket}) AS total`;
  const limits = { name: 10, join: 20, recover: 10, scan: 40, invite: 20, apple: 10, passkit: 120, wallet: 10, logo: 10 };
  if (!row || row.total > limits[action]) throw new AccessError("RATE_LIMITED");
}
