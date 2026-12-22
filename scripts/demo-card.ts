import { config } from "dotenv";
import { demo, localDatabase } from "../prisma/demo";
import { openDatabase } from "../src/server/database";
import { changeProgram, readProgram } from "../src/modules/programs/service";

config({ path: [".env", ".env.operator"], quiet: true });
const url = localDatabase(process.env.DATABASE_URL);
if (new URL(url).pathname !== "/dima_local") throw new Error("Base dima_local obligatoire");
const db = openDatabase(url);
const cafe = demo[0];
const actor = process.env.DEMO_OWNER_A || cafe.owner;
const fields = { title: "كارط النخيل", rewardLabel: "قهوة فابور", threshold: 10, color: "#006555" };

try {
  const program = await readProgram(db, actor, cafe.id);
  if (program.status === "DRAFT" && !program.title && !program.rewardLabel && !program.threshold && !program.color) {
    const draft = await changeProgram(db, actor, cafe.id, { kind: "edit", fields: { ...fields, revision: program.revision } });
    await changeProgram(db, actor, cafe.id, { kind: "activate", fields: { ...fields, revision: draft.revision } });
    console.log("Café de démonstration activé sur /join/" + cafe.slug);
  } else {
    console.log("Le programme existant est conservé.");
  }
} finally {
  await db.$disconnect();
}
