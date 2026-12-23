import { generateKeyPairSync } from "node:crypto";
import { expect, it } from "vitest";
import { demoLimits } from "../../src/modules/demo/config";
import { advance, balance, demoRequest, example, type Step } from "../../src/modules/demo/model";
import { sectors } from "../../src/modules/programs/input";
import { googleConfig, GoogleWallet } from "../../src/modules/wallet/google";

it("valide les dix modèles, les seuils et les textes publics", () => {
  for (const sector of sectors) {
    const design = example(sector);
    const request = { action: "prepare", design, step: 0 };
    expect(demoRequest.safeParse(request).success).toBe(true);
    for (const bad of [{ threshold: 1 }, { threshold: 2.5 }, { threshold: 101 }, { color: "#222" },
      { rewardLabel: "www.example.org" }, { merchantName: "https://a.co" }, { merchantName: "ABC\u202eDEF" },
      { logoId: null }, { icon: "url" }, { merchantName: "a".repeat(37) }]) {
      expect(demoRequest.safeParse({ ...request, design: { ...design, ...bad } }).success).toBe(false);
    }
  }
  for (const threshold of [2,9,100]) {
    let step: Step = 0;
    for (const score of [threshold-2,threshold-1,threshold,0,threshold-2]) {
      expect(balance(threshold, step)).toBe(score);
      step = advance(step);
    }
  }
});

it("aucun accès implicite avec configuration partielle ou quota invalide", () => {
  const flags = { GOOGLE_WALLET_ENABLED: "true", GOOGLE_WALLET_DEMO_ENABLED: "true" };
  expect(demoLimits({ GOOGLE_WALLET_ENABLED: "true" })).toBeNull();
  expect(demoLimits({ GOOGLE_WALLET_DEMO_ENABLED: "true" })).toBeNull();
  expect(demoLimits({ ...flags, GOOGLE_WALLET_DEMO_DAY: "0" })).toBeNull();
  expect(demoLimits(flags)).toMatchObject({ day: 100, ip: 3, minute: 20 });
});

it("classe dédiée en lecture seule, expiration immuable, aucun QR ni notification libre", async () => {
  const key = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const config = googleConfig({
    GOOGLE_WALLET_ENABLED: "true", GOOGLE_WALLET_ISSUER_ID: "123", APP_ORIGIN: "https://demo.example.org",
    GOOGLE_WALLET_LOGO_URL: "https://demo.example.org/logo.png",
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ type: "service_account", client_email: "demo@demo.iam.gserviceaccount.com",
      private_key: key.export({ type: "pkcs8", format: "pem" }).toString() }),
  })!;
  const writes: { path: string; body: object }[] = [];
  let approved = false;
  const google = new GoogleWallet(config, async (url, options) => {
    if (String(url).includes("oauth2.")) return Response.json({ access_token: "ok" });
    if (options?.method === "GET") {
      expect(String(url)).toMatch(/loyaltyClass\/123\.cliyan_demo_v1$/);
      return Response.json({ id: "123.cliyan_demo_v1", programName: "Cliyan · Démo",
        reviewStatus: approved ? "APPROVED" : "DRAFT" });
    }
    writes.push({ path: String(url).split("/v1/")[1]!, body: JSON.parse(String(options?.body)) });
    return Response.json({}, { status: writes.length === 2 ? 409 : 200 });
  });
  const state = { design: example("cafe"), version: 0, expires: new Date(Date.now()+86400000).toISOString(),
    generation: crypto.randomUUID(), pending: true, step: 0 as const };
  const signal = AbortSignal.timeout(1000);
  await expect(google.syncDemo(state, false, signal)).rejects.toMatchObject({ code: "CONFIG" });
  expect(writes).toEqual([]);
  approved = true;
  await google.syncDemo(state, false, signal);
  await google.syncDemo(state, false, signal);
  await google.syncDemo({ ...state, step: 3 }, true, signal);
  const id = google.demoId(state.generation);
  expect(writes.map(w => w.path)).toEqual(["loyaltyObject", "loyaltyObject", "loyaltyObject/"+id, "loyaltyObject/"+id]);
  expect(writes[0]!.body).toMatchObject({ id, classId: "123.cliyan_demo_v1", accountName: "Démo · Café Atlas",
    validTimeInterval: { end: { date: state.expires } }, loyaltyPoints: { balance: { string: "7 / 9" } } });
  expect(writes[3]!.body).toMatchObject({ loyaltyPoints: { balance: { string: "0 / 9" } } });
  expect(writes[3]!.body).not.toHaveProperty("validTimeInterval");
  expect(JSON.stringify(writes)).not.toMatch(/barcode|messages|linksModuleData|accountId|dima_card/i);
});
