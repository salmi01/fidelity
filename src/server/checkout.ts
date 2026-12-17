import { z } from "zod";
import { apiActor } from "./auth";
import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";

export async function checkoutActor(shop: string) {
  const actor = await apiActor();
  if (!merchantId.safeParse(shop).success) throw new AccessError("NOT_FOUND");
  return { actor, id: shop.toLowerCase() };
}

export function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new AccessError("INVALID_INPUT");
  return parsed.data;
}

export function operationKey(request: Request) {
  return validate(z.uuid(), request.headers.get("Idempotency-Key"));
}
