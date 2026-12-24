import { appleConfig } from "../apple/config";
import { pushPage } from "../apple/push";
import { openDatabase, type Database } from "../../server/database";
import { GoogleWallet, googleConfig } from "./google";
import { synchronize } from "./service";
import { demoLimits } from "../demo/config";
import { cleanDemo, runDemo } from "../demo/service";

let pool: Database | undefined;

export async function runWallet(maxBatches = 1) {
  const [apple, google] = await Promise.allSettled([runApple(maxBatches),runGoogle(maxBatches)]);
  if (google.status === "rejected") throw new Error("GOOGLE_WORKER_FAILED");
  if (apple.status === "rejected") throw new Error("APPLE_WORKER_FAILED");
  return { ...google.value, enabled:google.value.enabled || !!apple.value, apple:apple.value };
}

async function runApple(maxBatches: number) {
  const config = appleConfig(process.env,"service");
  if (!config) return;
  pool ??= openDatabase(process.env.DATABASE_URL!);
  const start = Date.now();
  const result = { jobs:0, errors:0 };
  for (let i=0;i<Math.min(12,maxBatches) && Date.now()-start<12000;i++) {
    const page = await pushPage(pool,config);
    result.jobs += page.count;
    result.errors += page.errors;
    if (page.count<8) break;
  }
  await cleanDemo(pool);
  return result;
}

async function runGoogle(maxBatches: number) {
  const config = googleConfig(process.env);
  if (!config) return { enabled: false, jobs: 0 };
  const url = process.env.DATABASE_URL;
  const key = process.env.CARD_QR_SIGNING_KEY;
  if (!url || !key || !/^[a-f0-9]{64}$/.test(key)) throw new Error("Configuration Wallet incomplète");
  pool ??= openDatabase(url);
  const provider = new GoogleWallet(config);
  const start = Date.now();
  const result = await synchronize(pool, provider, key);
  let batches = 1;
  let more = result.jobs > 0;
  while (more && batches < Math.min(maxBatches, 12) && Date.now() - start < 12000) {
    const next = await synchronize(pool, provider, key);
    for (const field of ["jobs","designs","cleaned","DONE","QUEUED","STALE","FAILED","RETRY","ERROR"] as const) {
      result[field] += next[field];
    }
    batches++;
    more = next.jobs > 0;
  }
  const limits = demoLimits(process.env);
  if (limits && Date.now() - start < 12000) {
    try {
      await cleanDemo(pool);
      if (!more && !result.ERROR && Date.now() - start < 9000) {
        await runDemo(pool, provider, limits, { action: "worker" }, "", "");
      }
    } catch {
      console.warn({ code: "DEMO_MAINTENANCE_SKIPPED" });
    }
  }
  return { enabled: true, ...result, batches, durationMs: Date.now() - start };
}

export async function closeWorker() {
  await pool?.$disconnect();
  pool = undefined;
}
