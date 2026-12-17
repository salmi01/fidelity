import { report } from "@/modules/merchants/report";
import { checkoutActor } from "@/server/checkout";
import { db } from "@/server/db";
import { respond } from "@/server/http";
import { reportFilter } from "@/server/management";

export function GET(request: Request, context: RouteContext<"/api/merchants/[merchantId]/summary">) {
  return respond(async () => {
    const { actor, id } = await checkoutActor((await context.params).merchantId);
    return report(db(), actor, id, reportFilter(new URL(request.url).searchParams));
  });
}
