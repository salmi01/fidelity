import { z } from "zod";
import { useInvitation } from "@/modules/merchants/team";
import { db } from "./db";
import { mutationBody, respond } from "./http";
import { apiActor } from "./auth";
import { validate } from "./checkout";
import { limit } from "./rate-limit";

export const emptyBody = z.strictObject({});
export function reportFilter(params: URLSearchParams) {
  return validate(z.strictObject({
    day: z.iso.date().refine(day => day >= "1900-01-01").optional(),
    after: z.uuid().optional(),
  }), Object.fromEntries(params));
}

export function invitationRequest(request: Request, accept: boolean) {
  return respond(async () => {
    const actor = await apiActor();
    const body = await mutationBody(request);
    await limit(request, "invite", actor);
    const { token } = validate(z.strictObject({ token: z.string().regex(/^[\w-]{43}$/) }), body);
    return useInvitation(db(), actor, token, accept);
  });
}
