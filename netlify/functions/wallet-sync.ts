import { runWallet } from "../../src/modules/wallet/worker";

export const config = { schedule: "0 * * * *" };

export default async function walletSync() {
  try {
    const result = await runWallet(12);
    if (result.enabled) console.info({ task: "wallet-sync", ...result });
    if ("ERROR" in result && result.ERROR) throw new Error();
  } catch {
    throw new Error("WALLET_WORKER_FAILED");
  }
}
