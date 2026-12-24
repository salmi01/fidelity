import type { Database } from "../../server/database";
import type { GoogleWallet } from "../wallet/google";
import { AccessError } from "../merchants/errors";
import type { DemoRequest, DemoResponse } from "./model";
import type { Limits } from "./config";

type Ticket = DemoResponse & { lease?: string; issued?: boolean; error?: "SESSION_INVALID" | "RATE_LIMITED" };
type Result = { ticket: Ticket }[];
type Gateway = Pick<GoogleWallet, "issuer" | "syncDemo" | "demoId" | "createSaveLink">;

export async function runDemo(db: Database, gateway: Gateway | { issuer: string }, limits: Limits,
  command: DemoRequest | { action: "worker" }, hash: string, source: string, fresh = false): Promise<DemoResponse> {
  const [row] = await db.$queryRaw<Result>`SELECT public.demo_command(
    ${hash},${source},${gateway.issuer},${JSON.stringify({ ...command, fresh })}::jsonb,${JSON.stringify(limits)}::jsonb) AS ticket`;
  let ticket = row!.ticket;
  if (ticket.lease && ticket.state) {
    const { generation, version, expires } = ticket.state;
    const budget = Math.min(6000, Date.parse(expires) - Date.now());
    if (budget <= 0) throw new AccessError("SESSION_INVALID");
    let ok = false;
    try {
      if (!("syncDemo" in gateway)) throw new AccessError("WALLET_UNAVAILABLE");
      await gateway.syncDemo(ticket.state, !!ticket.issued, AbortSignal.timeout(budget));
      ok = true;
    } catch {
      // Ni réponse Google, ni données personnelles dans les journaux.
    }
    const [finish] = await db.$queryRaw<Result>`SELECT public.demo_finish(
      ${generation}::uuid,${ticket.lease}::uuid,${version}::integer,${ok}) AS ticket`;
    ticket = finish!.ticket;
  }
  if (ticket.error) throw new AccessError(ticket.error);
  const { state, stale, ended } = ticket;
  const url = command.action === "open" && state && ticket.issued && !stale && "createSaveLink" in gateway
    ? gateway.createSaveLink(gateway.demoId(state.generation)) : undefined;
  return { state, stale, ended, url };
}

export async function cleanDemo(db: Database) {
  const [row] = await db.$queryRaw<{ count: number }[]>`SELECT public.demo_clean() AS count`;
  return row!.count;
}
