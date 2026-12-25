import { z } from "zod";
import type { PublicProfile, ShopProfile } from "../merchants/profile";
import { merchantName } from "../merchants/input";

export const sectors = ["cafe", "snack", "restaurant", "barber", "beauty", "wash", "bakery", "clothing", "perfume", "general"] as const;
export const icons = ["cup", "burger", "utensils", "scissors", "flower", "car", "croissant", "hanger", "bottle", "gift"] as const;
export type Sector = typeof sectors[number];
export type Stamp = typeof icons[number];
export const maxLogoBytes = 2 * 1024 * 1024;
export const hexColor = z.string().regex(/^#[a-fA-F0-9]{6}$/);
export const programFields = z.strictObject({
  title: merchantName.max(60),
  color: hexColor,
  rewardLabel: merchantName,
  threshold: z.number().int().min(2).max(100),
});
const identity = {
  sector: z.enum(sectors).nullable(),
  icon: z.enum(icons).nullable(),
  logoId: z.uuid().nullable(),
};
const revision = z.number().int().nonnegative().max(2147483647);
export const programPatch = programFields.extend(identity).partial().extend({
  revision, merchantName: merchantName.optional(),
  logo: z.string().max(4 * Math.ceil(maxLogoBytes / 3) + 24).optional(),
}).refine(v => Object.keys(v).length > 1 && !(v.logo !== undefined && v.logoId !== undefined));
export const confirmation = programFields.extend({
  revision, sector: identity.sector.default(null), icon: identity.icon.default(null),
  logoId: identity.logoId.default(null),
});

export type ProgramFields = z.infer<typeof programFields>;
export type Design = { icon: Stamp | null; logoId: string | null };
export type SyncState = "DISABLED" | "UNISSUED" | "PENDING" | "RETRY" | "FAILED" | "SYNCED";
export type Program = { profile?: ShopProfile } & {
  [K in keyof ProgramFields]: ProgramFields[K] | null;
} & Design & {
  id: string; merchantName: string; sector: Sector | null; revision: number;
  status: "ACTIVE" | "DRAFT"; sync: SyncState;
};
export type Offer = ProgramFields & Design & { profile?: PublicProfile; programId: string; merchantName: string };

export const logoPath = (id: string) => "/brand/logos/" + id + ".png";
