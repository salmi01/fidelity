import { it, expect } from "vitest";
import { digest, lookupCode, matchesQr, signedQr, token } from "../../src/modules/cards/crypto";
import { progress } from "../../src/modules/cards/progress";
import { programFields, programPatch } from "../../src/modules/programs/input";

it("sépare le QR, le code de secours et les secrets de session", () => {
  const key = "a".repeat(64);
  const card = { cardId: crypto.randomUUID(), merchantId: crypto.randomUUID(), qrVersion: 1 };
  const qr = signedQr(card, key);
  expect(qr).toBe(signedQr(card, key));
  expect(matchesQr(qr, card, ["b".repeat(64), key])).toBe(true);
  expect(matchesQr(qr, card, ["b".repeat(64)])).toBe(false);
  expect(matchesQr(qr, { ...card, qrVersion: 2 }, [key])).toBe(false);
  expect(matchesQr(qr, { ...card, merchantId: crypto.randomUUID() }, [key])).toBe(false);
  expect(matchesQr(qr.slice(0, -1) + (qr.endsWith("a") ? "b" : "a"), card, [key])).toBe(false);
  expect(lookupCode()).toMatch(/^[A-Z2-7]{16}$/);
  expect(token()).toHaveLength(43);
  expect(digest(token())).toMatch(/^[a-f0-9]{64}$/);
});

it("calcule les cadeaux et le reste du cycle à partir du solde", () => {
  expect(progress(9, 10)).toEqual({ current: 9, rewardsAvailable: 0, remaining: 1 });
  expect(progress(10, 10)).toEqual({ current: 0, rewardsAvailable: 1, remaining: 10 });
  expect(progress(22, 10)).toEqual({ current: 2, rewardsAvailable: 2, remaining: 8 });
});

it("accepte les libellés mixtes et refuse les champs réservés ou incohérents", () => {
  expect(programFields.safeParse({ title: "كارط", threshold: 2, color: "#00ffAB", rewardLabel: "Café فابور" }).success).toBe(true);
  for (const input of [{}, { threshold: 1 }, { threshold: 101 }, { threshold: 2.3 }, { threshold: "4" },
    { status: "ACTIVE" }, { color: "url(x)" }, { rewardLabel: " " }]) {
    expect(programPatch.safeParse({ revision: 0, ...input }).success).toBe(false);
  }
});
