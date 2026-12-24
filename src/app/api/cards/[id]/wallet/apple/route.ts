import { z } from "zod";
import { appleConfig } from "@/modules/apple/config";
import { download, issue, readPass } from "@/modules/apple/pass";
import { digest } from "@/modules/cards/crypto";
import { AccessError } from "@/modules/merchants/errors";
import { appleResponse } from "@/server/apple";
import { sessionFor } from "@/server/card-session";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { requireOrigin } from "@/server/http";
import { limit } from "@/server/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request, context: RouteContext<"/api/cards/[id]/wallet/apple">) {
  const id = z.uuid().toLowerCase().safeParse((await context.params).id).data;
  return appleResponse(async () => {
    requireOrigin(request);
    const config = appleConfig(process.env);
    if (!config || !id) throw new AccessError("NOT_FOUND");
    const session = await sessionFor(id);
    await limit(request,"apple",id);
    const serial = await issue(db(),config,id,digest(session));
    const data = serial && await readPass(db(),config,serial);
    if (!data || data.blocked) throw new AccessError("SESSION_INVALID");
    return download(config,data,runtimeSettings().CARD_QR_SIGNING_KEY);
  },id ? "/card/"+id : "/");
}
