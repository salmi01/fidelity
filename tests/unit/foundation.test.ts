import { describe, expect, it } from "vitest";
import { createMerchantInput } from "../../src/modules/merchants/input";
import { apiMessage, ary, clerkMessage } from "../../src/i18n/ary";
import { dateFormatter, numericDate, points } from "../../src/i18n/format";
import { parseSettings } from "../../src/server/env";

describe("darija", () => {
  it.each([
    [0, "ما بقات حتى نقطة"], [1, "نقطة وحدة"], [2, "جوج نقط"],
    [3, "3 نقاط"], [10, "10 نقاط"], [11, "11 نقطة"],
  ] as const)("%i", (count, text) => expect(points(count)).toBe(text));
  it("garde les chiffres latins", () => {
    expect(numericDate(new Date("2026-10-01T00:00:00Z"), "UTC")).toBe("01/10/2026");
  });
  it("sépare les chiffres de la date et de l'heure sans marque RTL", () => {
    const instant = new Date("2026-12-17T19:32:14Z");
    expect(dateFormatter("UTC", "second")(instant)).toBe("17/12/2026 · 19:32:14");
    expect(dateFormatter("Asia/Kolkata", "minute")(instant)).toBe("18/12/2026 · 01:02");
    expect(dateFormatter("UTC", "second")(new Date("2026-02-03T00:00:00Z"))).toBe("03/02/2026 · 00:00:00");
  });
  it("masque les erreurs brutes", () => {
    expect(clerkMessage("bad")).toBe(ary.unavailable);
    expect(clerkMessage("form_code_incorrect")).toBe(ary.codeError);
    expect(apiMessage("__proto__")).toBe(ary.errors.UNEXPECTED);
  });
});

it("accepte les noms mixtes et normalise uniquement le slug", () => {
  expect(createMerchantInput.parse({ name: " Café النخيل ", slug: "CAFE-01" })).toEqual({
    name: "Café النخيل", slug: "cafe-01", timezone: "Africa/Casablanca",
  });
});

it.each([{ name: " " }, { role: "OWNER" }, { clerkUserId: "user_bad" }, { timezone: "+01:00" },
  { slug: "café" }, { slug: "a--b" }, { name: "اسم\u202e" }])("refuse %j", (fields) => {
  expect(createMerchantInput.safeParse({ name: "محل", ...fields }).success).toBe(false);
});

it("refuse une configuration incomplète, les origines ambiguës et les clés dépareillées", () => {
  const env = {
    ...process.env, APP_ORIGIN: "http://localhost:3000", DATABASE_URL: "postgresql://localhost/test",
    CARD_QR_SIGNING_KEY: "a".repeat(64), RATE_LIMIT_KEY: "b".repeat(64),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_a", CLERK_SECRET_KEY: "sk_test_b", GOOGLE_WALLET_ENABLED: "false",
  };
  expect(parseSettings(env).APP_ORIGIN).toBe(env.APP_ORIGIN);
  for (const change of [{ DATABASE_URL: "" }, { APP_ORIGIN: "http://example.org" },
    { APP_ORIGIN: "https://example.org/path" }, { CLERK_SECRET_KEY: "sk_live_a" }]) {
    expect(() => parseSettings({ ...env, ...change })).toThrow();
  }
});
