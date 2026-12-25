import { z } from "zod";
import { webCard } from "@/modules/cards/service";
import { AccessError } from "@/modules/merchants/errors";
import { sessionFor } from "@/server/card-session";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { firstNameInput } from "@/modules/merchants/profile";
import { digest } from "@/modules/cards/crypto";
import { notifyWallet } from "@/server/wallet";
import { limit } from "@/server/rate-limit";
import { mutationBody, respond } from "@/server/http";

export function GET(request: Request, context: RouteContext<"/api/cards/[id]">) {
  return respond(async () => {
    const origin = request.headers.get("origin");
    if (origin && origin !== runtimeSettings().APP_ORIGIN) throw new AccessError("INVALID_ORIGIN");
    const id = z.uuid().safeParse((await context.params).id);
    if (!id.success) throw new AccessError("NOT_FOUND");
    return webCard(db(), id.data, await sessionFor(id.data), runtimeSettings().CARD_QR_SIGNING_KEY);
  });
}

export function POST(request: Request, context: RouteContext<"/api/cards/[id]">) {
  return respond(async () => {
    const id = z.uuid().safeParse((await context.params).id);
    if (!id.success) throw new AccessError("NOT_FOUND");
    const input = z.strictObject({firstName: firstNameInput}).safeParse(await mutationBody(request));
    if (!input.success) throw new AccessError("INVALID_INPUT");
    await limit(request, "name", id.data);
    const session = await sessionFor(id.data);
    const [row] = await db().$queryRaw<{ok:boolean}[]>`SELECT public.card_name(${id.data}::uuid,
      ${digest(session)},${input.data.firstName || null}) AS ok`;
    if (!row?.ok) throw new AccessError("SESSION_INVALID");
    notifyWallet({cardId:id.data});
    return webCard(db(), id.data, session, runtimeSettings().CARD_QR_SIGNING_KEY);
  });
}
