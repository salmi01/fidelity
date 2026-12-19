import { runWallet } from "../../src/modules/wallet/worker";

export const config = { schedule: "*/5 * * * *" };

export default async function walletSync() {
  try {
    const result = await runWallet();
    if (result.enabled) console.info({ task: "wallet-sync", ...result });
    if ("ERROR" in result && result.ERROR) throw new Error();
  } catch {
    throw new Error("WALLET_WORKER_FAILED");
  }
}
