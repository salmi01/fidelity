import { z } from "zod";
import { site } from "../../i18n/site";
import { programFields, sectors, type Sector } from "../programs/input";
import { catalog, modelFields } from "../programs/presentation";
import { merchantName } from "../merchants/input";

// Pas d'URL, d'identifiant de contact, de balisage ou de contrôle directionnel sur un pass public.
const label = merchantName.regex(/^[\p{L}\p{M}\p{N} &'’(),،%+!?؟\-]+$/u);
export const designSchema = programFields.omit({ title: true }).extend({
  merchantName: label.max(36), sector: z.enum(sectors), rewardLabel: label,
});
export type DemoDesign = z.infer<typeof designSchema>;
export function example(sector: Sector): DemoDesign {
  const fields = modelFields(sector, true);
  return { sector, color: fields.color, threshold: catalog[sector][2],
    rewardLabel: fields.rewardLabel!, merchantName: site.demo.example };
}

export const stepSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
export type Step = z.infer<typeof stepSchema>;
export const balance = (threshold: number, step: Step) => step === 3 ? 0 : threshold - 2 + step;
export const nextAction = (step: Step) => step === 3 ? "restart" : step === 2 ? "give" : "visit";
export function advance(step: Step): Step {
  return ([1, 2, 3, 0] as const)[step];
}

export const demoRequest = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("prepare"), design: designSchema, step: stepSchema }),
  z.strictObject({ action: z.enum(["open", "visit", "give", "restart", "end"]),
    generation: z.uuid(), version: z.int().nonnegative().max(2147483647), key: z.uuid() }),
]);
export type DemoRequest = z.infer<typeof demoRequest>;
export const snapshotSchema = z.object({
  apple: z.boolean().optional(),
  design: designSchema, step: stepSchema, version: z.int().nonnegative(), generation: z.uuid(),
  expires: z.string(), pending: z.boolean(),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export type DemoResponse = { state?: Snapshot; stale?: boolean; url?: string; ended?: boolean };
