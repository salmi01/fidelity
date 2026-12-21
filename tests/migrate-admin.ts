import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import pg from "pg";
import { localDatabase } from "../prisma/demo";

export async function verifyMigration(connection: string) {
  const target = new URL(localDatabase(connection, true));
  target.pathname = "/admin_fixture";
  const client = new pg.Client({ connectionString: target.href });
  await client.connect();
  try {
    for (const folder of readdirSync("prisma/migrations")
      .filter((x) => /^\d/.test(x))
      .sort()) {
      if (folder.endsWith("00100_admin")) {
        await client.query(`
          INSERT INTO pilot_access(clerk_user_id,enabled) VALUES ('user_before',true);
          SELECT set_config('dima.actor','user_before',false);
          SELECT * FROM open_merchant('Café','cafe','Africa/Casablanca');
          SELECT * FROM open_merchant('Salon','salon','Africa/Casablanca');
          UPDATE programs SET title='Test',reward_label='Café',threshold=5,color='#345678',status='ACTIVE',activated_at=now();
          INSERT INTO cards(merchant_id,program_id,balance,recovery_hash,lookup_code)
          SELECT merchant_id,id,3,repeat('a',64),repeat('B',16) FROM programs LIMIT 1;
          UPDATE merchants SET status='SUSPENDED' WHERE slug='salon';
        `);
      }
      await client.query(readFileSync("prisma/migrations/" + folder + "/migration.sql", "utf8"));
    }
    const [{ ok }] = (
      await client.query(`SELECT
      (SELECT count(*)=2 FROM subscriptions WHERE plan='Pilote' AND ends IS NULL AND price=0)
      AND (SELECT status='SUSPENDED' FROM merchants WHERE slug='salon')
      AND (SELECT count(*)=2 FROM programs WHERE threshold=5 AND status='ACTIVE')
      AND (SELECT balance=3 FROM cards)
      AND (SELECT quota=2 FROM platform_users WHERE user_id='user_before')
      AND (SELECT enabled FROM pilot_access WHERE clerk_user_id='user_before') AS ok`)
    ).rows;
    assert.equal(ok, true);
    console.log("Migration historique vérifiée");
  } finally {
    await client.end();
  }
}
