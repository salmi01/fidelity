import { AccessError } from "@/modules/merchants/errors";
import { createMerchantInput, merchantId } from "@/modules/merchants/input";
import { createMerchant, listMerchants } from "@/modules/merchants/service";
import { apiActor } from "@/server/auth";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";

export function POST(request: Request) {
  return respond(async () => {
    const actor = await apiActor();
    const parsed = createMerchantInput.safeParse(await mutationBody(request));
    if (!parsed.success) throw new AccessError("INVALID_INPUT");
    return createMerchant(db(), actor, parsed.data);
  }, 201);
}

export function GET(request: Request) {
  return respond(async () => {
    const actor = await apiActor();
    const cursor = merchantId.nullable().safeParse(new URL(request.url).searchParams.get("after"));
    if (!cursor.success) throw new AccessError("INVALID_INPUT");
    return listMerchants(db(), actor, cursor.data ?? undefined);
  });
}
