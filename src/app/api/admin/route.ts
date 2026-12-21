import { platform, directory } from "@/server/admin";
import { loadAdmin } from "@/server/admin-read";
import { change, query } from "@/modules/admin/input";
import { bill } from "@/modules/admin/billing";
import { mutate } from "@/modules/admin/mutations";
import { mutationBody, respond } from "@/server/http";
import { AccessError } from "@/modules/merchants/errors";

export function GET(request: Request) {
  return respond(async () => {
    const context = await platform();
    const q = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!q.success) throw new AccessError("INVALID_INPUT");
    return loadAdmin(context, q.data);
  });
}
export function POST(request: Request) {
  return respond(async () => {
    const context = await platform();
    const result = change.safeParse(await mutationBody(request));
    if (!result.success) throw new AccessError("INVALID_INPUT");
    const input = result.data;
    if (input.kind === "quota" || input.kind === "pilot" || input.kind === "suspend") {
      const { people } = await directory(0, 1, undefined, [input.target]);
      if (people[0]?.id !== input.target) throw new AccessError("NOT_FOUND");
    }
    if (
      input.kind === "payment" ||
      input.kind === "correct" ||
      input.kind === "extend" ||
      input.kind === "pause" ||
      input.kind === "contract"
    )
      return bill(context, input);
    return mutate(context, input);
  });
}
