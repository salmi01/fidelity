import { z } from "zod";

const version = z.int().min(0).max(2147483647);
const id = z.uuid().toLowerCase();
export const scanInput = z.union([
  z.strictObject({ qr: z.string().max(120).regex(/^dima\.1\.[0-9a-f-]{36}\.\d+\.[\w-]{43}$/) }),
  z.strictObject({ lookupCode: z.string().trim().toUpperCase().regex(/^[A-Z2-7]{16}$/) }),
]);
export const actionInput = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("EARN"), cardId: id, expectedVersion: version, confirmRecent: z.boolean().optional() }),
  z.strictObject({ kind: z.literal("REDEEM"), cardId: id, expectedVersion: version }),
]);
export const reverseInput = z.strictObject({
  expectedVersion: version,
  reason: z.string().trim().min(1).max(200).regex(/[\p{L}\p{N}]/u).regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u),
});
export type Intent = z.infer<typeof actionInput> |
  (z.infer<typeof reverseInput> & { kind: "REVERSE"; operationId: string });
export type ScanInput = z.infer<typeof scanInput>;
