import { z } from "zod";
import { blockCard } from "@/modules/merchants/team";
import { reverseInput } from "@/modules/loyalty/input";
import { checkoutActor, validate } from "@/server/checkout";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";

export function POST(request: Request, context: RouteContext<"/api/merchants/[merchantId]/cards/[id]/block">) {
  return respond(async () => {
    const params = await context.params;
    const { actor, id } = await checkoutActor(params.merchantId);
    const { reason } = validate(reverseInput.pick({ reason: true }), await mutationBody(request));
    return blockCard(db(), actor, id, validate(z.uuid(), params.id), reason);
  });
}
