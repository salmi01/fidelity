import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const token = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export function lookupCode() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  return Array.from(randomBytes(16), (b) => alphabet[b & 31]).join("");
}

type Identity = { merchantId: string; cardId: string; qrVersion: number };

export function signedQr(card: Identity, key: string) {
  const payload = `dima.1.${card.cardId}.${card.qrVersion}`;
  const signature = createHmac("sha256", Buffer.from(key, "hex"))
    .update(card.merchantId + "." + payload).digest("base64url");
  return payload + "." + signature;
}

export function matchesQr(value: string, activeCard: Identity, keys: string[]) {
  const received = Buffer.from(value);
  return keys.some((key) => {
    const expected = Buffer.from(signedQr(activeCard, key));
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}
