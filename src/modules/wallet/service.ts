import { setTimeout as wait } from "node:timers/promises";
import type { Database } from "../../server/database";
import { digest, signedQr } from "../cards/crypto";
import { AccessError } from "../merchants/errors";
import { type WalletCard, type WalletDesign, type WalletProvider, WalletError } from "./provider";

type Job = WalletCard & { leaseToken: string; deactivate: boolean; classReady: boolean };
type DesignJob = WalletDesign & { leaseToken: string; revision: number; issuer: string };
type Status = "STALE" | "QUEUED" | "DONE" | "FAILED" | "RETRY";
type Pass = { externalId: string; state: "PENDING" | "ACTIVE" | "INACTIVE" };

export async function claim(db: Database, target: string | null) {
  const rows = await db.$queryRaw<{data:Job}[]>`SELECT data FROM public.enriched_jobs(${target}::uuid) AS data`;
  return rows.map(row => row.data);
}

export async function claimDesign(db: Database, programId: string | null) {
  const [row] = await db.$queryRaw<{data:DesignJob}[]>`SELECT data FROM public.enriched_design(${programId}::uuid) AS data`;
  return row?.data;
}

export async function deliverDesign(db: Database, provider: WalletProvider, job: DesignJob,
  signal = AbortSignal.timeout(9000)) {
  let failure: string | null = null;
  try {
    if (job.issuer !== provider.issuer) throw new WalletError("CONFIG");
    await provider.syncDesign(job, signal);
  } catch (error) {
    failure = error instanceof WalletError ? error.code : "NETWORK";
  }
  const [row] = await db.$queryRaw<{status: Status}[]>`
    SELECT public.finish_design(${job.programId}::uuid,${job.leaseToken}::uuid,
      ${job.revision}::int,${failure}::text) AS status`;
  if (!row) throw new WalletError("REMOTE");
  if (failure) console.error({ code: "WALLET_DESIGN", status: row.status, failure });
  return row.status;
}

export async function deliver(db: Database, provider: WalletProvider, key: string, job: Job) {
  let failure: string | null = null;
  try {
    if (job.externalId !== provider.issuer + ".dima_card_" + job.cardId) throw new WalletError("CONFIG");
    // Le délai couvre OAuth et tous les appels restants, sous le bail de 60 secondes.
    const signal = AbortSignal.timeout(9000);
    if (job.deactivate) await provider.deactivate(job.externalId, signal);
    else {
      if (job.pending && !job.classReady) {
        const design = await claimDesign(db, job.programId);
        if (!design || await deliverDesign(db, provider, design, signal) !== "DONE") throw new WalletError("REMOTE");
      }
      await provider.syncCard(job, signedQr(job, key), signal);
    }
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

export type WalletTarget = { cardId: string } | { programId: string };

export async function synchronizeTarget(db: Database, provider: WalletProvider, key: string, target: WalletTarget) {
  const start = Date.now();
  let jobs = 0;
  let status: Status | "SKIPPED" = "SKIPPED";
  // Si une écriture arrive pendant l'appel, le détenteur du bail reprend la dernière version.
  while (jobs < 3 && Date.now() - start < 10000) {
    if ("cardId" in target) {
      const [job] = await claim(db, target.cardId);
      if (!job) break;
      status = await deliver(db, provider, key, job);
    } else {
      const job = await claimDesign(db, target.programId);
      if (!job) break;
      status = await deliverDesign(db, provider, job);
    }
    jobs++;
    if (status !== "QUEUED") break;
  }
  return { jobs, status, durationMs: Date.now() - start };
}

export async function synchronize(db: Database, provider: WalletProvider, key: string) {
  const start = Date.now();
  const [jobs, design, cleaned] = await Promise.all([
    claim(db, null), claimDesign(db, null), db.$queryRaw<{removed:number}[]>`SELECT public.clean_logos() AS removed`,
  ]);
  const tasks = jobs.map(job => deliver(db, provider, key, job));
  if (design) tasks.push(deliverDesign(db, provider, design));
  const outcomes = await Promise.allSettled(tasks);
  const counts = { DONE: 0, QUEUED: 0, STALE: 0, FAILED: 0, RETRY: 0, ERROR: 0 };
  for (const result of outcomes) counts[result.status === "fulfilled" ? result.value : "ERROR"]++;
  return { durationMs: Date.now() - start, jobs: tasks.length, designs: Number(!!design),
    cleaned: cleaned[0]?.removed ?? 0, ...counts };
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
