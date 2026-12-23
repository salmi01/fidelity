import { localDatabase } from "../prisma/demo";
import { openDatabase } from "../src/server/database";
import { synchronize } from "../src/modules/wallet/service";
import { FakeWallet } from "./integration/fake-wallet";
import { config } from "../netlify/functions/wallet-sync";

const db = openDatabase(localDatabase(process.env.DATABASE_URL, true));
const provider = new FakeWallet();
const every = config.schedule === "0 * * * *" ? 60 : Number(config.schedule.split(" ")[0]?.slice(2));
if (!Number.isInteger(every) || every < 1 || 60 % every !== 0) throw new Error("Cadence invalide");
const runs = 1440 / every;
try {
  // Exécutions rapprochées avec le pool local. Ni attente réelle ni tarification distante.
  const start = performance.now();
  for (let i = 0; i < runs; i++) {
    const result = await synchronize(db, provider, "a".repeat(64));
    if (result.jobs) throw new Error("La file de recette doit être au repos");
  }
  console.log("Wallet simulation", { runs, previousRuns: 288, avoidedPerMonth: (288-runs)*30,
    elapsedMs: Math.round(performance.now() - start), calls: provider.calls });
} finally {
  await db.$disconnect();
}
