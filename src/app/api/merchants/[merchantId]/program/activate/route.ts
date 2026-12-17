import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { programFields } from "@/modules/programs/input";
import { changeProgram } from "@/modules/programs/service";
import { apiActor } from "@/server/auth";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";

export function POST(request: Request, context: RouteContext<"/api/merchants/[merchantId]/program/activate">) {
  return respond(async () => {
    const actor = await apiActor();
    const id = merchantId.safeParse((await context.params).merchantId);
    if (!id.success) throw new AccessError("NOT_FOUND");
    const fields = programFields.safeParse(await mutationBody(request));
    if (!fields.success) throw new AccessError("INVALID_INPUT");
    return changeProgram(db(), actor, id.data, { kind: "activate", fields: fields.data });
  });
}
