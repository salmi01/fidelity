import { z } from "zod";

const postgres = z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
  const url = new URL(value);
  return !url.hostname.endsWith(".neon.tech") || url.username === "dima_app";
});
const secret = z.string().regex(/^[0-9a-f]{64}$/);
const origin = z.url({ protocol: /^https?$/ }).refine((value) => {
  const url = new URL(value);
  return value === url.origin && (url.protocol === "https:" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
});

const settings = z.object({
  APP_ORIGIN: origin,
  DATABASE_URL: postgres,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().regex(/^pk_(test|live)_[\w-]+={0,2}$/),
  CLERK_SECRET_KEY: z.string().regex(/^sk_(test|live)_[\w-]+$/),
  CLERK_JWT_KEY: z.string().optional(),
  CARD_QR_SIGNING_KEY: secret,
  CARD_QR_PREVIOUS_KEY: secret.optional(),
  RATE_LIMIT_KEY: secret,
  GOOGLE_WALLET_ENABLED: z.enum(["false", "true"]).default("false"),
}).refine((s) => s.CARD_QR_SIGNING_KEY !== s.RATE_LIMIT_KEY, { path: ["RATE_LIMIT_KEY"] })
  .refine((s) => s.CLERK_SECRET_KEY.split("_")[1] === s.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.split("_")[1],
  { path: ["CLERK_SECRET_KEY"] });

export function parseSettings(env: NodeJS.ProcessEnv) {
  const result = settings.safeParse(env);
  if (!result.success) {
    const keys = result.error.issues.map((i) => i.path.join("."));
    throw new Error("Configuration absente ou invalide pour " + keys.join(", "));
  }
  return result.data;
}

export function runtimeSettings() {
  return parseSettings(process.env);
}
