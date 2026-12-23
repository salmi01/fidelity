import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { maxLogoBytes, programPatch } from "@/modules/programs/input";
import { limit } from "@/server/rate-limit";
import { changeProgram, readProgram } from "@/modules/programs/service";
import { apiActor } from "@/server/auth";
import { notifyApple } from "@/server/apple";
import { notifyWallet } from "@/server/wallet";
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
    const fields = programPatch.safeParse(await mutationBody(request, 4 * Math.ceil(maxLogoBytes / 3) + 4096));
    if (!fields.success) throw new AccessError("INVALID_INPUT");
    if (fields.data.logo) await limit(request, "logo", actor);
    const program = await changeProgram(db(), actor, id.data, { kind: "edit", fields: fields.data });
    if (program.sync === "PENDING") notifyWallet({ programId: program.id });
    else notifyApple(program.id);
    return program;
  });
}
