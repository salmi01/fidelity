import { z } from "zod";
import { revoke } from "@/modules/merchants/team";
import { checkoutActor, validate } from "@/server/checkout";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";
import { emptyBody } from "@/server/management";

export function POST(request: Request, context: RouteContext<"/api/merchants/[merchantId]/invitations/[id]/revoke">) {
  return respond(async () => {
    const params = await context.params;
    const { actor, id } = await checkoutActor(params.merchantId);
    validate(emptyBody, await mutationBody(request));
    return revoke(db(), actor, id, validate(z.uuid(), params.id), "invitations");
  });
}
