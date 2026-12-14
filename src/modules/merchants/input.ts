import { z } from "zod";

export const clerkId = z.string().regex(/^user_[a-zA-Z0-9]{1,120}$/);
export const merchantId = z.uuid();
export const merchantName = z.string().trim().min(1).max(80)
  .regex(/[\p{L}\p{N}]/u).regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u);

const timezones = new Set([...Intl.supportedValuesOf("timeZone"), "UTC"]);

export const createMerchantInput = z.strictObject({
  name: merchantName,
  slug: z.string().trim().toLowerCase().min(3).max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  timezone: z.string().refine((value) => timezones.has(value)).default("Africa/Casablanca"),
});

export type CreateMerchantInput = z.infer<typeof createMerchantInput>;
