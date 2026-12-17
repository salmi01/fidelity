import { expect, it } from "vitest";
import { calculate } from "../../src/modules/loyalty/rules";
import { actionInput, reverseInput } from "../../src/modules/loyalty/input";

const state = { balance: 12, threshold: 10, version: 12, recent: true };
const action = { kind: "REDEEM", cardId: crypto.randomUUID(), expectedVersion: 12 } as const;
it("conserve le surplus et exige une nouvelle confirmation pour une visite rapprochée", () => {
  expect(calculate(state, action)).toEqual({ balanceAfter: 2, versionAfter: 13, delta: -10 });
  expect(() => calculate(state, { ...action, kind: "EARN" })).toThrow("RECENT_EARN");
  expect(() => calculate(state, { ...action, expectedVersion: 11 })).toThrow("STALE_CARD");
});
it("refuse les deltas clients, les motifs vides et les corrections de correction", () => {
  expect(actionInput.safeParse({ ...action, delta: 100 }).success).toBe(false);
  expect(reverseInput.safeParse({ expectedVersion: 0, reason: "   " }).success).toBe(false);
  expect(() => calculate(state, { kind: "REVERSE", reason: "خطأ", operationId: crypto.randomUUID(),
    expectedVersion: 12 }, { kind: "REVERSE", delta: 1, corrections: [] })).toThrow("INVALID_REVERSAL");
});
