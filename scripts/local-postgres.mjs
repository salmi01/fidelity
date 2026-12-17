import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config({
  path: [".env.development.local", ".env.local", ".env.development", ".env"],
  quiet: true,
});

const connectionString = process.env.DATABASE_URL;
const url = URL.parse(connectionString);
if (
  process.platform !== "win32" ||
  !["postgres:", "postgresql:"].includes(url?.protocol) ||
  url.host !== "127.0.0.1:55438" ||
  url.pathname !== "/dima_local"
) {
  process.exit(0);
}

async function checkConnection() {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    await client.query("SELECT 1");
  } finally {
    await client.end();
  }
}

function startPostgres() {
  const data = resolve(".qa/devpg");
  const ctl = resolve(process.env.ProgramFiles, "PostgreSQL/18/bin/pg_ctl.exe");
  if (!existsSync(ctl) || !existsSync(resolve(data, "PG_VERSION"))) {
    throw new Error("Vérifie l’installation de PostgreSQL 18 et le dossier .qa/devpg.");
  }
  const run = (...args) =>
    spawnSync(ctl, ["-D", data, ...args], { windowsHide: true, stdio: "inherit" });
  const status = run("status");
  if (status.status === 0) return;
  if (status.status !== 3 || run("-l", resolve(".qa/devpg.log"), "-w", "start").status !== 0) {
    throw new Error("Démarrage impossible. Consulte .qa/devpg.log.");
  }
}

try {
  await checkConnection().catch(async (error) => {
    if (error.code !== "ECONNREFUSED") throw error;
    startPostgres();
    await checkConnection();
  });
  console.log("PostgreSQL local prêt (dima_local).");
} catch (error) {
  console.error("PostgreSQL local indisponible.", error.code ?? error.message);
  process.exitCode = 1;
}
