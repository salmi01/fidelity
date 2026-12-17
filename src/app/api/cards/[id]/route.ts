import { z } from "zod";
import { webCard } from "@/modules/cards/service";
import { AccessError } from "@/modules/merchants/errors";
import { sessionFor } from "@/server/card-session";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { respond } from "@/server/http";

export function GET(request: Request, context: RouteContext<"/api/cards/[id]">) {
  return respond(async () => {
    const origin = request.headers.get("origin");
    if (origin && origin !== runtimeSettings().APP_ORIGIN) throw new AccessError("INVALID_ORIGIN");
    const id = z.uuid().safeParse((await context.params).id);
    if (!id.success) throw new AccessError("NOT_FOUND");
    return webCard(db(), id.data, await sessionFor(id.data), runtimeSettings().CARD_QR_SIGNING_KEY);
  });
}
