import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { readMerchant } from "@/modules/merchants/service";
import { apiActor } from "@/server/auth";
import { db } from "@/server/db";
import { respond } from "@/server/http";

export function GET(_request: Request, context: RouteContext<"/api/merchants/[merchantId]">) {
  return respond(async () => {
    const actor = await apiActor();
    const id = merchantId.safeParse((await context.params).merchantId);
    if (!id.success) throw new AccessError("NOT_FOUND");
    return readMerchant(db(), actor, id.data);
  });
}
