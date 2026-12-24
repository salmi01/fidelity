import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { demoLimits } from "@/modules/demo/config";
import { demoRequest } from "@/modules/demo/model";
import { runDemo } from "@/modules/demo/service";
import { AccessError } from "@/modules/merchants/errors";
import { googleConfig, GoogleWallet } from "@/modules/wallet/google";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";
import { rateBucket } from "@/server/rate-limit";

import { appleConfig } from "@/modules/apple/config";
import { notifyApple } from "@/server/apple";
const options = { path: "/api/demo", httpOnly: true, secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const };

export function POST(request: Request) {
  return respond(async () => {
    const apple = new URL(request.url).searchParams.get("wallet") === "apple";
    const name = apple ? "cliyan_apple" : "cliyan_demo";
    const config = apple ? appleConfig(process.env,"demo") : undefined;
    if (apple && !config) throw new AccessError("WALLET_UNAVAILABLE");
    const limits = demoLimits(process.env,apple);
    if (!limits) throw new AccessError("WALLET_UNAVAILABLE");
    const input = demoRequest.safeParse(await mutationBody(request, 1536));
    if (!input.success) throw new AccessError("INVALID_INPUT");
    const jar = await cookies();
    const existing = jar.get(name)?.value;
    const prepare = input.data.action === "prepare";
    if ((!existing && !prepare) || (existing && !/^[a-f0-9]{64}$/.test(existing))) {
      throw new AccessError("SESSION_INVALID");
    }
    const token = existing || randomBytes(32).toString("hex");
    const hash = createHash("sha256").update(token).digest("hex");
    const gateway = config ? { issuer: "apple:" + config.scope } : new GoogleWallet(googleConfig(process.env)!);
    const clear = () => jar.set(name, "", { ...options, maxAge: 0 });
    try {
      const result = await runDemo(db(), gateway, limits, input.data, hash, rateBucket(request, apple ? "apple-demo" : "demo"), !existing);
      if (config && result.state && !prepare && !result.stale) notifyApple(result.state.generation);
      if (result.ended) clear();
      if (result.state && !existing) jar.set(name, token, { ...options, expires: new Date(result.state.expires) });
      return result;
    } catch (error) {
      // Un ancien onglet ne doit jamais effacer la nouvelle session du navigateur.
      if (prepare && error instanceof AccessError && error.code === "SESSION_INVALID") clear();
      throw error;
    }
  });
}
