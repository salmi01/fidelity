import { z } from "zod";
import { firstNameInput } from "@/modules/merchants/profile";
import { issueCard } from "@/modules/cards/service";
import { AccessError } from "@/modules/merchants/errors";
import { setSession, slugSchema } from "@/server/card-session";
import { db } from "@/server/db";
import { mutationBody, respond } from "@/server/http";
import { limit } from "@/server/rate-limit";

export function POST(request: Request, context: RouteContext<"/api/join/[slug]">) {
  return respond(async () => {
    const body = await mutationBody(request);
    await limit(request, "join");
    const input = z.strictObject({ firstName: firstNameInput.optional() }).safeParse(body);
    if (!input.success) throw new AccessError("INVALID_INPUT");
    const slug = slugSchema.safeParse((await context.params).slug);
    if (!slug.success) throw new AccessError("NOT_FOUND");
    const { session, ...card } = await issueCard(db(), slug.data, input.data.firstName);
    await setSession(card.cardId, session);
    return card;
  }, 201);
}
