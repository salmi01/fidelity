import { z } from "zod";
import { recoverCard } from "@/modules/cards/service";
import { AccessError } from "@/modules/merchants/errors";
import { secretSchema, setSession } from "@/server/card-session";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";
import { limit } from "@/server/rate-limit";

export function POST(request: Request) {
  return respond(async () => {
    const body = await mutationBody(request);
    await limit(request, "recover");
    const parsed = z.strictObject({ token: secretSchema }).safeParse(body);
    if (!parsed.success) throw new AccessError("RECOVERY_INVALID");
    const { session, ...card } = await recoverCard(db(), parsed.data.token);
    await setSession(card.cardId, session);
    return card;
  });
}
