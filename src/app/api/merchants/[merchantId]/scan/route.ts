import { scanInput } from "@/modules/loyalty/input";
import { scan } from "@/modules/loyalty/service";
import { checkoutActor, validate } from "@/server/checkout";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { mutationBody, respond } from "@/server/http";
import { limit } from "@/server/rate-limit";

export function POST(request: Request, context: RouteContext<"/api/merchants/[merchantId]/scan">) {
  return respond(async () => {
    const { actor, id } = await checkoutActor((await context.params).merchantId);
    const body = await mutationBody(request);
    await limit(request, "scan", actor);
    const { CARD_QR_SIGNING_KEY: key, CARD_QR_PREVIOUS_KEY: old } = runtimeSettings();
    return scan(db(), actor, id, validate(scanInput, body), old ? [key, old] : [key]);
  });
}
