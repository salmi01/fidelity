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
      if (folder.endsWith("00100_personnalisation")) {
        await client.query(`
          INSERT INTO card_sessions(session_hash,merchant_id,card_id,expires_at)
          SELECT repeat('c',64),merchant_id,id,now()+interval '1 day' FROM cards;
          INSERT INTO wallet_passes(merchant_id,card_id,provider,external_id,state,synced_version)
          SELECT merchant_id,id,'GOOGLE','123.dima_card_'||id,'ACTIVE',version FROM cards;
        `);
      }
      if (folder.endsWith("_apple")) {
        await client.query(`INSERT INTO demo_sessions(hash,issuer,source,design,step,expires)
          VALUES(repeat('a',64),'123','fixture','{}',2,now()+interval '1 day')`);
      }
      await client.query(readFileSync("prisma/migrations/" + folder + "/migration.sql", "utf8"));
    }
    const [{ ok }] = (
      await client.query(`SELECT
      (SELECT count(*)=2 FROM subscriptions WHERE plan='Pilote' AND ends IS NULL AND price=0)
      AND (SELECT status='SUSPENDED' FROM merchants WHERE slug='salon')
      AND (SELECT count(*)=2 FROM programs WHERE threshold=5 AND status='ACTIVE' AND revision=0 AND color='#345678'
        AND icon IS NULL AND logo_id IS NULL AND sector IS NULL)
      AND (SELECT count(*)=2 FROM wallet_designs WHERE target_revision=0)
      AND (SELECT legacy_title='Test' AND state='ACTIVE' FROM wallet_passes)
      AND (SELECT count(*)=1 FROM web_design((SELECT id FROM cards),repeat('c',64))
        WHERE balance=3 AND title='Test' AND "logoId" IS NULL)
      AND (SELECT balance=3 AND first_name IS NULL AND length(member_id)=20 AND member_id<>lookup_code FROM cards)
      AND (SELECT count(*)=2 FROM merchants WHERE card_profile=\'{}\'::jsonb)
      AND (SELECT step=2 AND issuer='123' FROM demo_sessions)
      AND NOT EXISTS (SELECT FROM apple.passes)
      AND (SELECT quota=2 FROM platform_users WHERE user_id='user_before')
      AND (SELECT enabled FROM pilot_access WHERE clerk_user_id='user_before') AS ok`)
    ).rows;
    assert.equal(ok, true);
    console.log("Migration historique vérifiée");
  } finally {
    await client.end();
  }
}
