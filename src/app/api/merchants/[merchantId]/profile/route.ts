import { z } from "zod";
import { AccessError } from "@/modules/merchants/errors";
import { shopProfileInput } from "@/modules/merchants/profile";
import { asActor } from "@/modules/merchants/service";
import { apiActor } from "@/server/auth";
import { notifyWallet } from "@/server/wallet";
import { db } from "@/server/db";
import { respond, mutationBody } from "@/server/http";

export function PATCH(request: Request, context: RouteContext<"/api/merchants/[merchantId]/profile">) {
  return respond(async () => {
    const actor = await apiActor();
    const id = z.uuid().safeParse((await context.params).merchantId);
    if (!id.success) throw new AccessError("NOT_FOUND");
    const parsed = z.strictObject({ revision:z.number().int().nonnegative(), previous: shopProfileInput, profile: shopProfileInput })
      .safeParse(await mutationBody(request, 16384));
    if (!parsed.success) throw new AccessError("INVALID_INPUT");
    const updated = await asActor(db(), actor, async tx => {
      const [access] = await tx.$queryRaw<{ok:boolean}[]>`SELECT public.can_design(${id.data}::uuid) AS ok`;
      if (!access?.ok) throw new AccessError("FORBIDDEN");
      const [result] = await tx.$queryRaw<{ok:boolean}[]>`SELECT public.save_shop_profile(${id.data}::uuid,
        ${JSON.stringify(parsed.data.previous)}::jsonb,${JSON.stringify(parsed.data.profile)}::jsonb,${parsed.data.revision}::int) AS ok`;
      if (!result?.ok) throw new AccessError("PROGRAM_CHANGED");
      return tx.program.findUniqueOrThrow({where:{merchantId:id.data}, select:{id:true,revision:true}});
    });
    if (updated.revision !== parsed.data.revision) notifyWallet({programId:updated.id});
    return {profile:parsed.data.profile, revision:updated.revision};
  });
}
