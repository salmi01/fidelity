import { merchantId } from "@/modules/merchants/input";
import { draftLogo } from "@/modules/programs/service";
import { db } from "@/server/db";
import { apiActor } from "@/server/auth";
import { AccessError } from "@/modules/merchants/errors";

export async function GET(_request: Request, context: RouteContext<"/api/merchants/[merchantId]/program/logo">) {
  const id = merchantId.safeParse((await context.params).merchantId);
  const headers = { "Cache-Control": "private, no-store", "Content-Type": "image/png" };
  try {
    const png = id.success && await draftLogo(db(), await apiActor(), id.data);
    if (png) return new Response(new Uint8Array(png), { headers });
  } catch (error) {
    if (!(error instanceof AccessError)) throw error;
  }
  return new Response(null, { status: 404, headers });
}
