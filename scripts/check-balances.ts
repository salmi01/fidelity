import { config } from "dotenv";
import pg from "pg";
import { localDatabase } from "../prisma/demo";

config({ path: ".env.migration", quiet: true });
const client = new pg.Client({ connectionString: localDatabase(process.env.DIRECT_URL) });
await client.connect();
try {
  await client.query("BEGIN READ ONLY");
  const result = await client.query(`
    SELECT count(*) AS cards, count(*) FILTER (WHERE balance <> total OR version <> entries) AS mismatches
    FROM (
      SELECT c.id, c.balance, c.version, coalesce(sum(o.delta),0) AS total, count(o.id) AS entries
      FROM cards c LEFT JOIN operations o ON o.card_id=c.id AND o.merchant_id=c.merchant_id
      GROUP BY c.id
    ) ledger`);
  console.log(result.rows[0]);
  if (result.rows[0].mismatches !== "0") process.exitCode = 1;
} finally {
  await client.end();
}
