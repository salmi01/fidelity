import { z } from "zod";
import { merchantName } from "../merchants/input";

export const programFields = z.strictObject({
  title: merchantName.max(60),
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  rewardLabel: merchantName,
  threshold: z.number().int().min(2).max(100),
});
export const programPatch = programFields.partial().refine((v) => Object.keys(v).length > 0);

export type ProgramFields = z.infer<typeof programFields>;
export type Program = {
  [K in keyof ProgramFields]: ProgramFields[K] | null;
} & { status: "ACTIVE" | "DRAFT" };
export type Offer = ProgramFields & { programId: string; merchantName: string };
