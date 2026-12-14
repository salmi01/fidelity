import "server-only";
import { type Database, openDatabase } from "./database";
import { runtimeSettings } from "./env";

const shared = globalThis as typeof globalThis & { dimaDatabase?: Database };

export function db() {
  return shared.dimaDatabase ??= openDatabase(runtimeSettings().DATABASE_URL);
}
