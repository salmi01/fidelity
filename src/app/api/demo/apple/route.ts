import { cookies } from "next/headers";
import { z } from "zod";
import { appleConfig } from "@/modules/apple/config";
import { download, issue, readPass } from "@/modules/apple/pass";
import { digest } from "@/modules/cards/crypto";
import { demoLimits } from "@/modules/demo/config";
import { AccessError } from "@/modules/merchants/errors";
import { appleResponse } from "@/server/apple";
import { db } from "@/server/db";
import { requireOrigin } from "@/server/http";
import { limit } from "@/server/rate-limit";

export const runtime = "nodejs";
export function GET() {
  return Response.json({available:!!appleConfig(process.env,"demo") && !!demoLimits(process.env,true)},
    {headers:{"Cache-Control":"no-store"}});
}

export function POST(request: Request) {
  return appleResponse(async () => {
    requireOrigin(request);
    const config = appleConfig(process.env,"demo");
    if (!config || !demoLimits(process.env,true)) throw new AccessError("NOT_FOUND");
    const token = (await cookies()).get("cliyan_apple")?.value;
    const generation = z.uuid().safeParse(new URL(request.url).searchParams.get("generation")).data;
    if (!token || !generation) throw new AccessError("SESSION_INVALID");
    await limit(request,"apple",generation);
    const serial = await issue(db(),config,generation,digest(token),true);
    const data = serial && await readPass(db(),config,serial);
    if (!data || !data.expires) throw new AccessError("SESSION_INVALID");
    return download(config,data,"");
  },"/#demo-card");
}
