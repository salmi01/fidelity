import { testApple } from "./test-apple";
import { spawnSync } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import pg from "pg";
import { verifyMigration } from "./migrate-admin";
import { config } from "dotenv";

async function freePort() {
  const server = createServer();
  await new Promise<void>((done, fail) => server.once("error", fail).listen(0, "127.0.0.1", done));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Port indisponible");
  await new Promise<void>((done) => server.close(() => done()));
  return address.port;
}

const defaultBin = "C:/Program Files/PostgreSQL/18/bin";
const bin = process.env.PG_BIN ?? (existsSync(defaultBin) ? defaultBin : "");
const temp = realpathSync(tmpdir());
const work = mkdtempSync(join(temp, "dima-pg-"));
const data = join(work, "cluster");
const password = () => randomBytes(24).toString("hex");
const admin = password();
const app = password();
const operator = password();
const platform = password();

const port = await freePort();
const url = (role: string, pass: string) => `postgresql://${role}:${pass}@127.0.0.1:${port}/`;
const direct = url("dima_migrate", admin) + "dima_test";
const actor = url("dima_app", app) + "dima_test";
const operatorUrl = url("dima_operator", operator) + "dima_test";

function run(command: string, args: string[], env = process.env) {
  const result = spawnSync(command, args, { stdio: "inherit", env, windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Échec de " + command + " " + args[0]);
}
function cli(path: string, args: string[], extra: Record<string, string> = {}) {
  run(process.execPath, [resolve("node_modules", path), ...args], { ...process.env, ...extra });
}
async function sql(connectionString: string, query: string) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query(query);
  } finally {
    await client.end();
  }
}

let started = false;
try {
  writeFileSync(join(work, "pw"), admin + "\n", { mode: 0o600 });
  run(join(bin, "initdb"), ["-D", data, "-E", "UTF8", "--locale=C", "-U", "dima_migrate",
    "--auth=scram-sha-256", "--pwfile=" + join(work, "pw")]);
  run(join(bin, "pg_ctl"), ["-D", data, "-w", "-l", join(work, "postgres.log"), "-o",
    `-p ${port} -h 127.0.0.1 -c timezone=UTC`, "start"]);
  started = true;
  const bootstrap = url("dima_migrate", admin) + "postgres";
  await sql(bootstrap, "CREATE DATABASE dima_test");
  await sql(bootstrap, "CREATE DATABASE admin_fixture");
  await verifyMigration(direct);
  await sql(direct, `CREATE ROLE dima_app LOGIN PASSWORD '${app}';
    CREATE ROLE dima_platform LOGIN PASSWORD '${platform}'; CREATE ROLE dima_operator LOGIN PASSWORD '${operator}';`);
  cli("prisma/build/index.js", ["migrate", "deploy"], { DIRECT_URL: direct });
  cli("prisma/build/index.js", ["migrate", "diff", "--from-config-datasource",
    "--to-schema", "prisma/schema.prisma", "--exit-code"], { DIRECT_URL: direct });
  await sql(direct, readFileSync("prisma/grants.sql", "utf8"));
  await sql(direct, "INSERT INTO platform_users(user_id,quota) VALUES ('user_demoOwnerA',100),('user_demoOwnerB',100)");
  const testDb = {
    ADMIN_DATABASE_URL: url("dima_platform",platform)+"dima_test",
    DATABASE_URL: actor, SEED_DATABASE_URL: direct, PILOT_DATABASE_URL: operatorUrl,
    DEMO_OWNER_A: "user_demoOwnerA", DEMO_STAFF_A: "user_demoStaffA",
    DEMO_OWNER_B: "user_demoOwnerB", DEMO_STAFF_B: "user_demoStaffB",
  };
  cli("tsx/dist/cli.mjs", ["prisma/seed.ts"], testDb);
  cli("tsx/dist/cli.mjs", ["prisma/seed.ts"], testDb);
  cli("tsx/dist/cli.mjs", ["scripts/pilot.ts", "enable", "user_testPilot"], testDb);
  cli("tsx/dist/cli.mjs", ["scripts/pilot.ts", "disable", "user_disabled"], testDb);
  cli("vitest/vitest.mjs", ["run", "tests/integration"], testDb);
  cli("tsx/dist/cli.mjs", ["scripts/check-balances.ts"], { DIRECT_URL: direct });
  await sql(direct, readFileSync("prisma/verify-lot-04.sql", "utf8"));
  await sql(direct, readFileSync("prisma/verify-lot-05.sql", "utf8"));
  await sql(direct, readFileSync("prisma/verify-lot-06.sql", "utf8"));
  cli("tsx/dist/cli.mjs", ["tests/measure-wallet.ts"], testDb);

  if (!process.argv.includes("--db-only")) {
    const live = process.argv.includes("--clerk");
    if (live) config({ path: ".env", quiet: true });
    const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    const sk = process.env.CLERK_SECRET_KEY;
    if (live && (!pk?.startsWith("pk_test_") || !sk?.startsWith("sk_test_"))) {
      throw new Error("Seules les clés de développement Clerk sont acceptées");
    }
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const env = {
      APP_ORIGIN: "http://localhost:" + await freePort(),
      ADMIN_DATABASE_URL: testDb.ADMIN_DATABASE_URL, ADMIN_CLERK_IDS: "user_platformAdmin",
      DATABASE_URL: actor, APPLE_WALLET_ENABLED:"false", APPLE_WALLET_DEMO_ENABLED:"false", APPLE_WALLET_MAINTENANCE:"false", GOOGLE_WALLET_ENABLED: "false", GOOGLE_WALLET_DEMO_ENABLED: "false",
      CARD_QR_SIGNING_KEY: randomBytes(32).toString("hex"), RATE_LIMIT_KEY: randomBytes(32).toString("hex"),
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: live ? pk! : "pk_test_" + Buffer.from("dima-test.clerk.accounts.dev$").toString("base64url"),
      CLERK_SECRET_KEY: live ? sk! : "sk_test_" + password(),
      CLERK_JWT_KEY: live ? "" : publicKey.export({ type: "spki", format: "pem" }).toString(),
      ISOLATED_BUILD: "1",
    };
    cli("next/dist/bin/next", ["build"], env);
    cli("@playwright/test/cli.js", ["test"], {
      ...env, CLERK_RECIPE: live ? "live" : "local", TEST_OPERATOR_URL: operatorUrl,
      TEST_SIGNING_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    });
    if (!live) {
      const googleKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
      const walletEnv = {
        ...env, ...testApple(), APP_ORIGIN: "http://localhost:" + await freePort(), CLERK_RECIPE: "wallet",
        GOOGLE_WALLET_DEMO_ENABLED: "true",
        GOOGLE_WALLET_ENABLED: "true", GOOGLE_WALLET_ISSUER_ID: "123456789",
        GOOGLE_WALLET_LOGO_URL: "https://example.invalid/logo.png",
        GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ type: "service_account",
          client_email: "test@isolated.iam.gserviceaccount.com",
          private_key: googleKey.export({ type: "pkcs8", format: "pem" }).toString() }),
      };
      // Le bouton de la landing page est prérendu, comme en recette Netlify.
      cli("next/dist/bin/next", ["build"], walletEnv);
      cli("@playwright/test/cli.js", ["test"], walletEnv);
    }
  }
} finally {
  if (started) run(join(bin, "pg_ctl"), ["-D", data, "-w", "-m", "fast", "stop"]);
  if (dirname(realpathSync(work)) === temp && realpathSync(work) === work) {
    rmSync(work, { recursive: true, maxRetries: 3 });
  }
}
