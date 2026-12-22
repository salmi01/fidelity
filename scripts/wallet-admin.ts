import { config } from "dotenv";
import { z } from "zod";
import { openDatabase } from "../src/server/database";

config({ path: ".env.operator", quiet: true });
const [action, shop, card] = process.argv.slice(2);
const url = process.env.PILOT_DATABASE_URL;
if (!url || new URL(url).username !== "dima_operator") throw new Error("Connexion dima_operator requise");
const db = openDatabase(url);
try {
  if (action === "list") {
    console.table(await db.$queryRaw`SELECT * FROM public.wallet_failures ORDER BY merchant_id,card_id`);
    console.table(await db.$queryRaw`SELECT * FROM public.design_failures ORDER BY merchant_id`);
  } else if (action === "retry-design" && z.uuid().safeParse(shop).success) {
    const [row] = await db.$queryRaw<{ok:boolean}[]>`SELECT public.retry_design(${shop}::uuid) AS ok`;
    if (!row?.ok) throw new Error();
    console.log("Reprise du design planifiée.");
  } else if (action === "retry" && z.uuid().safeParse(shop).success && z.uuid().safeParse(card).success) {
    const [row] = await db.$queryRaw<{ ok: boolean }[]>`
      SELECT public.wallet_retry(${shop}::uuid,${card}::uuid) AS ok`;
    if (!row?.ok) throw new Error();
    console.log("Reprise planifiée.");
  } else throw new Error();
} catch {
  console.error("Vérifier les droits et la tâche. Commandes possibles list, retry <commerce> <carte>, retry-design <commerce>.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
