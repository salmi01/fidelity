import { config } from "dotenv";
import { z } from "zod";
import { openDatabase } from "../src/server/database";
import { clerkId } from "../src/modules/merchants/input";

config({ path: ".env.operator", quiet: true });
const input = z.tuple([z.enum(["enable", "disable"]), clerkId]).safeParse(process.argv.slice(2));
if (!input.success || !process.env.PILOT_DATABASE_URL) {
  console.error("Définir PILOT_DATABASE_URL puis exécuter pnpm pilot enable|disable user_…");
  process.exit(1);
}
const [action, clerkUserId] = input.data;
const enabled = action === "enable";
const db = openDatabase(process.env.PILOT_DATABASE_URL);
try {
  await db.pilotAccess.upsert({
    where: { clerkUserId }, update: { enabled }, create: { clerkUserId, enabled },
  });
  console.log(enabled ? "Création de commerces autorisée." : "Création de commerces désactivée.");
} catch {
  console.error("Accès pilote inchangé. Vérifier la connexion et les droits de l’opérateur.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
