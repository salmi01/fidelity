import { z } from "zod";
import { AccessError } from "@/modules/merchants/errors";
import { googleConfig, GoogleWallet } from "@/modules/wallet/google";
import { saveCard } from "@/modules/wallet/service";
import { sessionFor } from "@/server/card-session";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { mutationBody, respond } from "@/server/http";
import { limit } from "@/server/rate-limit";

export function POST(request: Request, context: RouteContext<"/api/cards/[id]/wallet/google">) {
  return respond(async () => {
    const config = googleConfig(process.env);
    const id = z.uuid().toLowerCase().safeParse((await context.params).id);
    if (!config || !id.success) throw new AccessError("NOT_FOUND");
    const body = await mutationBody(request);
    if (!z.strictObject({}).safeParse(body).success) throw new AccessError("INVALID_INPUT");
    const session = await sessionFor(id.data);
    await limit(request, "wallet", id.data);
    return saveCard(db(), new GoogleWallet(config), runtimeSettings().CARD_QR_SIGNING_KEY, id.data, session);
  });
}
