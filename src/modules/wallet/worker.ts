import { openDatabase, type Database } from "../../server/database";
import { GoogleWallet, googleConfig } from "./google";
import { synchronize } from "./service";

let pool: Database | undefined;

export async function runWallet() {
  const config = googleConfig(process.env);
  if (!config) return { enabled: false, jobs: 0 };
  const url = process.env.DATABASE_URL;
  const key = process.env.CARD_QR_SIGNING_KEY;
  if (!url || !key || !/^[a-f0-9]{64}$/.test(key)) throw new Error("Configuration Wallet incomplète");
  pool ??= openDatabase(url);
  const result = await synchronize(pool, new GoogleWallet(config), key);
  return { enabled: true, ...result };
}

export async function closeWorker() {
  await pool?.$disconnect();
  pool = undefined;
}
