import { z } from "zod";
import { actionInput } from "@/modules/loyalty/input";
import { historyPage, operate } from "@/modules/loyalty/service";
import { activity } from "@/modules/merchants/report";
import { reportFilter } from "@/server/management";
import { checkoutActor, operationKey, validate } from "@/server/checkout";
import { db } from "@/server/db";
import { notifyWallet } from "@/server/wallet";
import { mutationBody, respond } from "@/server/http";

type Context = RouteContext<"/api/merchants/[merchantId]/operations">;

export function POST(request: Request, context: Context) {
  return respond(async () => {
    const { actor, id } = await checkoutActor((await context.params).merchantId);
    const input = validate(actionInput, await mutationBody(request));
    const result = await operate(db(), actor, id, operationKey(request), input);
    notifyWallet({ cardId: result.current.cardId });
    return result;
  });
}

export function GET(request: Request, context: Context) {
  return respond(async () => {
    const { actor, id } = await checkoutActor((await context.params).merchantId);
    const params = new URL(request.url).searchParams;
    if (!params.has("cardId")) return activity(db(), actor, id, reportFilter(params));
    const card = validate(z.uuid(), params.get("cardId"));
    const before = validate(z.coerce.number().int().positive().max(2147483647), params.get("before"));
    return historyPage(db(), actor, id, card, before);
  });
}
