import { config } from "dotenv";
import { closeWorker, runWallet } from "../src/modules/wallet/worker";

config({ path: [".env.local", ".env"], quiet: true });
try {
  const result = await runWallet();
  console.log(result);
  if ("ERROR" in result && (result.ERROR || result.FAILED)) process.exitCode = 1;
} catch {
  console.error("Échec du traitement Wallet. Vérifier la configuration et les droits SQL.");
  process.exitCode = 1;
} finally {
  await closeWorker();
}
