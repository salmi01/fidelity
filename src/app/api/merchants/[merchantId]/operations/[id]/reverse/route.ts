import { z } from "zod";
import { reverseInput } from "@/modules/loyalty/input";
import { operate } from "@/modules/loyalty/service";
import { checkoutActor, operationKey, validate } from "@/server/checkout";
import { db } from "@/server/db";
import { notifyWallet } from "@/server/wallet";
import { mutationBody, respond } from "@/server/http";

export function POST(request: Request, context: RouteContext<"/api/merchants/[merchantId]/operations/[id]/reverse">) {
  return respond(async () => {
    const params = await context.params;
    const { actor, id } = await checkoutActor(params.merchantId);
    const input = validate(reverseInput, await mutationBody(request));
    const result = await operate(db(), actor, id, operationKey(request), {
      ...input, kind: "REVERSE", operationId: validate(z.uuid().toLowerCase(), params.id),
    });
    notifyWallet({ cardId: result.current.cardId });
    return result;
  });
}
