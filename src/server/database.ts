import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

export function openDatabase(connectionString: string) {
  const adapter = new PrismaPg({ connectionString, max: 4, connectionTimeoutMillis: 5000 });
  return new PrismaClient({ adapter });
}

export type Database = ReturnType<typeof openDatabase>;
