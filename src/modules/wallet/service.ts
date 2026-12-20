import { setTimeout as wait } from "node:timers/promises";
import type { Database } from "../../server/database";
import { digest, signedQr } from "../cards/crypto";
import { AccessError } from "../merchants/errors";
import { type WalletCard, type WalletProvider, WalletError } from "./provider";

type Job = WalletCard & { leaseToken: string; deactivate: boolean };
type Status = "STALE" | "QUEUED" | "DONE" | "FAILED" | "RETRY";
type Pass = { externalId: string; state: "PENDING" | "ACTIVE" | "INACTIVE" };

export function claim(db: Database, target: string | null) {
  return db.$queryRaw<Job[]>`SELECT * FROM public.wallet_claim_display(${target}::uuid)`;
}

export async function deliver(db: Database, provider: WalletProvider, key: string, job: Job) {
  let failure: string | null = null;
  try {
    if (job.externalId !== provider.issuer + ".dima_card_" + job.cardId) throw new WalletError("CONFIG");
    // Le délai couvre OAuth et tous les appels restants, sous le bail de 60 secondes.
    const signal = AbortSignal.timeout(9000);
    if (job.deactivate) await provider.deactivate(job.externalId, signal);
    else await provider.syncCard(job, signedQr(job, key), signal);
  } catch (error) {
    failure = error instanceof WalletError ? error.code : "NETWORK";
  }
  const [row] = await db.$queryRaw<{ status: Status }[]>`
    SELECT public.wallet_finish(${job.cardId}::uuid,${job.leaseToken}::uuid,
      ${job.version}::int,${job.deactivate},${failure}::text) AS status`;
  if (!row) throw new WalletError("REMOTE");
  if (row.status === "FAILED") console.error({ code: "WALLET_RETRY_LIMIT", failure });
  return row.status;
}

export async function synchronize(db: Database, provider: WalletProvider, key: string) {
  const start = Date.now();
  const jobs = await claim(db, null);
  const outcomes = await Promise.allSettled(jobs.map(job => deliver(db, provider, key, job)));
  const counts = { DONE: 0, QUEUED: 0, STALE: 0, FAILED: 0, RETRY: 0, ERROR: 0 };
  for (const result of outcomes) counts[result.status === "fulfilled" ? result.value : "ERROR"]++;
  return { durationMs: Date.now() - start, jobs: jobs.length, ...counts };
}

export async function saveCard(db: Database, provider: WalletProvider, key: string, cardId: string, session: string) {
  const prepare = async () => {
    const [pass] = await db.$queryRaw<Pass[]>`
      SELECT * FROM public.wallet_prepare(${cardId}::uuid,${digest(session)},${provider.issuer})`;
    if (!pass) throw new AccessError("SESSION_INVALID");
    if (pass.externalId !== provider.issuer + ".dima_card_" + cardId) throw new AccessError("WALLET_UNAVAILABLE");
    return pass;
  };
  let pass = await prepare();
  if (pass.state === "PENDING") {
    const [job] = await claim(db, cardId);
    if (job) {
      await deliver(db, provider, key, job);
      // Le solde, la session ou le statut peuvent avoir changé pendant l'appel.
      pass = await prepare();
    } else {
      // Un double clic peut intervenir pendant l'émission par un autre processus.
      for (const delay of [150, 350, 700]) {
        await wait(delay);
        pass = await prepare();
        if (pass.state !== "PENDING") break;
      }
    }
  }
  if (pass.state !== "ACTIVE") throw new AccessError("WALLET_UNAVAILABLE");
  return { url: provider.createSaveLink(pass.externalId) };
}
