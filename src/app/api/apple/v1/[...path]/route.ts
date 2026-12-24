import { z } from "zod";
import { appleConfig, authorized, seal } from "@/modules/apple/config";
import { download, readPass } from "@/modules/apple/pass";
import { AccessError } from "@/modules/merchants/errors";
import { appleResponse } from "@/server/apple";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { boundedJson } from "@/server/http";
import { limit } from "@/server/rate-limit";

export const runtime = "nodejs";
const headers = {"Cache-Control":"private, no-store"};
const empty = (status: number) => new Response(null,{status,headers});
const push = z.object({pushToken:z.string().regex(/^[a-fA-F0-9]{32,256}$/)});
const logs = z.object({logs:z.array(z.string().max(2048)).max(16)});

function handle(req: Request, ctx: RouteContext<"/api/apple/v1/[...path]">) {
  return appleResponse(async () => {
    const config = appleConfig(process.env,"service");
    if (!config) return empty(404);
    await limit(req,"passkit");
    const {path} = await ctx.params;
    const [resource,id,action,type,serial] = path;
    if (resource === "log" && path.length===1 && req.method==="POST") {
      if (!logs.safeParse(await boundedJson(req,8192)).success) return empty(400);
      return empty(200);
    }
    if (resource==="passes" && path.length===3 && req.method==="GET" && id===config.type && z.uuid().safeParse(action).success) {
      if (!authorized(config,action!,req.headers.get("authorization"))) return empty(401);
      const data = await readPass(db(),config,action!);
      return data ? download(config,data,runtimeSettings().CARD_QR_SIGNING_KEY,req) : empty(404);
    }
    if (resource!=="devices" || !id || !/^[\w.-]{1,256}$/.test(id) || action!=="registrations" || type!==config.type)
      return empty(404);
    const fingerprint = config.device(id);
    if (path.length===4 && req.method==="GET") {
      const since = new URL(req.url).searchParams.get("passesUpdatedSince") ?? "0";
      if (!/^\d{1,19}$/.test(since) || BigInt(since)>9223372036854775807n) return empty(400);
      const rows = await db().$queryRaw<{serial:string;stamp:string}[]>`
        SELECT * FROM public.apple_list(${config.scope},${fingerprint},${BigInt(since)})`;
      return rows.length ? Response.json({serialNumbers:rows.map(row=>row.serial),lastUpdated:rows[0]!.stamp},{headers}) : empty(204);
    }
    if (path.length!==5 || !serial || !z.uuid().safeParse(serial).success || req.method==="GET") return empty(404);
    if (!authorized(config,serial,req.headers.get("authorization"))) return empty(401);
    let token = null;
    if (req.method==="POST") {
      const parsed = push.safeParse(await boundedJson(req,1024));
      if (!parsed.success) throw new AccessError("INVALID_INPUT");
      token = seal(config,parsed.data.pushToken);
    }
    const [result] = await db().$queryRaw<{status:number}[]>`
      SELECT public.apple_register(${config.scope},${serial}::uuid,${fingerprint},${token}::text) AS status`;
    return empty(result!.status);
  });
}
export { handle as GET, handle as POST, handle as DELETE };
