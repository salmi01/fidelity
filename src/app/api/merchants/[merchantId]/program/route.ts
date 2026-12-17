import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { programPatch } from "@/modules/programs/input";
import { changeProgram, readProgram } from "@/modules/programs/service";
import { apiActor } from "@/server/auth";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";

type Context = RouteContext<"/api/merchants/[merchantId]/program">;

export function GET(_request: Request, context: Context) {
  return respond(async () => {
    const actor = await apiActor();
    const id = merchantId.safeParse((await context.params).merchantId);
    if (!id.success) throw new AccessError("NOT_FOUND");
    return readProgram(db(), actor, id.data);
  });
}

export function PATCH(request: Request, context: Context) {
  return respond(async () => {
    const actor = await apiActor();
    const id = merchantId.safeParse((await context.params).merchantId);
    if (!id.success) throw new AccessError("NOT_FOUND");
    const fields = programPatch.safeParse(await mutationBody(request));
    if (!fields.success) throw new AccessError("INVALID_INPUT");
    return changeProgram(db(), actor, id.data, { kind: "edit", fields: fields.data });
  });
}
