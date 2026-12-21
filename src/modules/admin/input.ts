import { z } from "zod";
import { clerkId, merchantId } from "../merchants/input";
import { terms, plans, states, methods } from "./terms";
import { day } from "./calendar";

export const reason = z
  .string()
  .trim()
  .min(3)
  .max(300)
  .regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u);
export const query = z.strictObject({
  section: z
    .enum(["dashboard", "users", "shops", "history", "subscriptions", "payments"])
    .default("dashboard"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(100).default(""),
  shop: merchantId.optional(),
  status: z.enum(["", "ACTIVE", "SUSPENDED"]).default(""),
  range: z.enum(["1", "7", "30", "custom"]).default("7"),
  from: day.optional(),
  to: day.optional(),
  plan: z.enum(plans).optional(),
  state: z.enum(states).optional(),
  due: z.enum(["soon", "past"]).optional(),
  method: z.enum(methods).optional(),
  actor: clerkId.optional(),
  action: z
    .enum(["pilot", "quota", "shop", "note", "suspend", "pause", "payment", "contract", "extend", "correct"])
    .optional(),
});
export type Query = z.infer<typeof query>;
const base = { target: merchantId, reason, today: day, revision: z.number().int().nonnegative() };
const renewal = { ...base, months: z.number().int().min(1).max(120), resume: day, start: day, end: day };
export const change = z.discriminatedUnion("kind", [
  z.strictObject({ ...base, kind: z.literal("contract"), terms }),
  z.strictObject({ ...base, kind: z.literal("pause"), enabled: z.boolean() }),
  z.strictObject({ ...renewal, kind: z.literal("extend") }),
  z.strictObject({
    ...renewal,
    kind: z.literal("payment"),
    key: z.uuid(),
    paidOn: day,
    method: z.enum(methods),
    amount: z.number().int().positive().max(999999999),
    reference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
  }),
  z.strictObject({
    ...base,
    kind: z.literal("correct"),
    key: z.uuid(),
    original: z.uuid(),
    restore: z.boolean(),
  }),
  z.strictObject({ kind: z.literal("pilot"), target: clerkId, enabled: z.boolean(), reason }),
  z.strictObject({ kind: z.literal("suspend"), target: clerkId, enabled: z.boolean(), reason }),
  z.strictObject({
    kind: z.literal("quota"),
    target: clerkId,
    quota: z.number().int().min(1).max(100000),
    reason,
  }),
  z.strictObject({ kind: z.literal("shop"), target: merchantId, enabled: z.boolean(), reason }),
  z.strictObject({
    kind: z.literal("note"),
    target: merchantId,
    body: z.string().trim().min(1).max(1000),
    reason,
  }),
]);
export type Change = z.infer<typeof change>;
export function authorized(ids: string | undefined, id: string | null) {
  return !!id && clerkId.safeParse(id).success && !!ids?.split(",").some((s) => s.trim() === id);
}
