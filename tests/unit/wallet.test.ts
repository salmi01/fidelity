import { generateKeyPairSync, verify } from "node:crypto";
import { expect, it } from "vitest";
import { googleConfig, GoogleWallet } from "../../src/modules/wallet/google";
import type { WalletCard } from "../../src/modules/wallet/provider";
import { runWallet } from "../../src/modules/wallet/worker";
import { config as schedule } from "../../netlify/functions/wallet-sync";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const env = {
  APP_ORIGIN: "https://loyalty.example.org", GOOGLE_WALLET_ENABLED: "true", GOOGLE_WALLET_ISSUER_ID: "123",
  GOOGLE_WALLET_LOGO_URL: "https://example.org/logo.png",
  GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ type: "service_account", client_email: "test@demo.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString() }),
};
const card: WalletCard = {
  cardId: "abc", programId: "def", merchantId: "ghi", merchantName: "Café النخيل", title: "كارط",
  color: "#006555", rewardLabel: "قهوة", qrVersion: 1, version: 9, threshold: 10, balance: 8,
  externalId: "123.dima_card_abc", pending: true, lookupCode: "ABCD2345EFGH6782",
};

function decode(value: string) {
  const [header, payload, signature] = value.split(".");
  expect(verify("RSA-SHA256", Buffer.from(header + "." + payload), publicKey,
    Buffer.from(signature!, "base64url"))).toBe(true);
  return JSON.parse(Buffer.from(payload!, "base64url").toString());
}

it("vérifie la classe avant le PATCH, publie le logo versionné et rétablit le repli", async () => {
  const path = "https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass/123.dima_program_def";
  const writes: unknown[] = [];
  let id = "123.dima_program_def";
  const http: typeof fetch = async (url, init) => {
    if (url === "https://oauth2.googleapis.com/token") return Response.json({access_token:"test"});
    expect(url).toBe(path);
    if (init?.method === "GET") return Response.json({ id });
    expect(init?.method).toBe("PATCH");
    writes.push(JSON.parse(String(init?.body)));
    return Response.json({});
  };
  const google = new GoogleWallet(googleConfig(env)!,http);
  const logoId = crypto.randomUUID();
  const send = (logoId:string|null) => google.syncDesign({...card,logoId},AbortSignal.timeout(2000));
  await send(logoId);
  await send(null);
  id = "other";
  await expect(send(logoId)).rejects.toMatchObject({code:"CONFIG"});
  expect(writes).toEqual(["https://loyalty.example.org/brand/logos/"+logoId+".png",env.GOOGLE_WALLET_LOGO_URL]
    .map(uri => ({issuerName:card.merchantName,programName:card.title,hexBackgroundColor:card.color,
      textModulesData:[],linksModuleData:{uris:[]},reviewStatus:"UNDER_REVIEW",programLogo:{sourceUri:{uri}}})));
});

it("ignore les clés si désactivé, valide la configuration avant tout réseau", async () => {
  const invalid = { ...env, GOOGLE_SERVICE_ACCOUNT_JSON: "INVALID_SECRET" };
  expect(googleConfig({ ...invalid, GOOGLE_WALLET_ENABLED: "false" })).toBeNull();
  expect(() => googleConfig(invalid)).toThrow(/^Configuration Google Wallet invalide/);
  expect(() => googleConfig({ ...env, GOOGLE_WALLET_LOGO_URL: "http://localhost" })).toThrow();
  expect(schedule.schedule).toBe("0 * * * *");
  const before = process.env.GOOGLE_WALLET_ENABLED;
  try {
    process.env.GOOGLE_WALLET_ENABLED = "false";
    expect(await runWallet()).toEqual({ enabled: false, jobs: 0 });
  } finally {
    if (before === undefined) delete process.env.GOOGLE_WALLET_ENABLED;
    else process.env.GOOGLE_WALLET_ENABLED = before;
  }
});

it("signe les JWT, réutilise la classe et l'objet et synchronise un solde absolu", async () => {
  const calls: { url: string; method: string; body: Record<string, unknown> }[] = [];
  const statuses = [404, 409, 200, 404, 409, 200, 200, 200];
  const http: typeof fetch = async (url, options) => {
    expect(options?.signal).toBeDefined();
    if (url === "https://oauth2.googleapis.com/token") {
      const assertion = new URLSearchParams(String(options?.body)).get("assertion")!;
      expect(decode(assertion)).toMatchObject({ aud: url, scope: "https://www.googleapis.com/auth/wallet_object.issuer" });
      return Response.json({ access_token: "test" });
    }
    calls.push({ url: String(url), method: options!.method!, body: JSON.parse(String(options!.body ?? "{}")) });
    return Response.json({}, { status: statuses.shift() });
  };
  const google = new GoogleWallet(googleConfig(env)!, http);
  const signal = AbortSignal.timeout(5000);
  await google.syncDesign({ ...card, logoId: null, profile:{hours:"8–18",whatsapp:"+212600000001"} }, signal);
  await google.syncCard({...card,firstName:"نور",memberId:"public-member"}, "qr-test", signal);
  expect(calls[1]?.body).toMatchObject({textModulesData:[{id:"hours",body:"8–18"}],
    linksModuleData:{uris:[{id:"whatsapp",uri:"https://wa.me/212600000001"}]}});
  expect(calls[0]?.method).toBe("GET");
  expect(calls[1]?.body).toMatchObject({ id: "123.dima_program_def", programName: card.title });
  expect(calls[2]).toMatchObject({ method: "PATCH", url: expect.stringMatching(/loyaltyClass\/123\.dima_program_def$/),
    body: { hexBackgroundColor: card.color, programLogo: { sourceUri: { uri: env.GOOGLE_WALLET_LOGO_URL } } } });
  expect(calls[4]?.body).not.toHaveProperty("hexBackgroundColor");
  expect(calls[4]?.body).not.toHaveProperty("loyaltyPoints.balance.int");
  for (const index of [3, 5]) {
    expect(calls[index]?.body).toMatchObject({ loyaltyPoints: { balance: { int: null, string: "8 / 10" } } });
  }
  expect(calls[4]?.body).toMatchObject({ accountName:"نور", accountId:"public-member", id: card.externalId, classId: "123.dima_program_def",
    heroImage: { sourceUri: { uri: "https://loyalty.example.org/brand/stamps/v1-006555-10-8.png" } },
    barcode: { type: "QR_CODE", value: "qr-test", alternateText: card.lookupCode }, loyaltyPoints: { balance: { string: "8 / 10" } } });
  const link = google.createSaveLink(card.externalId);
  expect(link.length).toBeLessThan(1800);
  const claims = decode(link.split("/").at(-1)!);
  expect(claims).toMatchObject({ aud: "google", typ: "savetowallet", origins: ["loyalty.example.org"] });
  expect(claims.payload).toEqual({ loyaltyObjects: [{ id: card.externalId }] });
  await google.syncCard({ ...card, balance: 0 }, "new-qr", signal);
  expect(calls[6]).toMatchObject({ method: "PATCH", body: { loyaltyPoints: { balance: { int: null, string: "0 / 10" } } } });
  await google.deactivate(card.externalId, signal);
  expect(calls[7]).toMatchObject({ method: "PATCH", body: { state: "INACTIVE" } });
});
