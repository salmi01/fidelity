import { createInvitation } from "@/modules/merchants/team";
import { checkoutActor, validate } from "@/server/checkout";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";
import { emptyBody } from "@/server/management";

export function POST(request: Request, context: RouteContext<"/api/merchants/[merchantId]/invitations">) {
  return respond(async () => {
    const { actor, id } = await checkoutActor((await context.params).merchantId);
    validate(emptyBody, await mutationBody(request));
    return createInvitation(db(), actor, id);
  }, 201);
}
