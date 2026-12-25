import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { z } from "zod";
import { ary } from "../../i18n/ary";
import { points } from "../../i18n/format";
import { cardProgress, stampPath } from "../cards/display";
import { profileRows } from "../merchants/profile";
import { logoPath } from "../programs/input";
import { balance, type Snapshot } from "../demo/model";
import { site } from "../../i18n/site";
import { type WalletCard, type WalletDesign, type WalletProvider, WalletError } from "./provider";

const tokenEndpoint = "https://oauth2.googleapis.com/token";
const api = "https://walletobjects.googleapis.com/walletobjects/v1/";
const scope = "https://www.googleapis.com/auth/wallet_object.issuer";
const credentials = z.object({
  type: z.literal("service_account"),
  client_email: z.email().endsWith(".iam.gserviceaccount.com"),
  private_key: z.string().min(1),
});

type Config = { issuer: string; logo: string; origin: string; email: string; key: KeyObject };

export function googleConfig(env: Readonly<Record<string, string | undefined>>): Config | null {
  if (env.GOOGLE_WALLET_ENABLED !== "true") return null;
  try {
    const issuer = z.string().regex(/^\d{1,30}$/).parse(env.GOOGLE_WALLET_ISSUER_ID);
    const logo = new URL(env.GOOGLE_WALLET_LOGO_URL ?? "");
    if (logo.protocol !== "https:" || logo.username || logo.password || logo.search || logo.hash) throw new Error();
    const origin = new URL(env.APP_ORIGIN ?? "").host;
    const account = credentials.parse(JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON ?? ""));
    const key = createPrivateKey(account.private_key);
    if (key.asymmetricKeyType !== "rsa" || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) throw new Error();
    return { issuer, origin, logo: logo.href, email: account.client_email, key };
  } catch {
    throw new Error("Configuration Google Wallet invalide. Vérifier l’émetteur, le logo HTTPS et le compte de service.");
  }
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

export class GoogleWallet implements WalletProvider {
  constructor(private readonly config: Config, private readonly http: typeof fetch = fetch) {}

  get issuer() { return this.config.issuer; }

  private jwt(claims: object) {
    const iat = Math.floor(Date.now() / 1000);
    const input = encode({ alg: "RS256", typ: "JWT" }) + "." +
      encode({ iss: this.config.email, iat, exp: iat + 600, ...claims });
    return input + "." + sign("RSA-SHA256", Buffer.from(input), this.config.key).toString("base64url");
  }

  createSaveLink(id: string) {
    const jwt = this.jwt({ aud: "google", typ: "savetowallet", origins: [this.config.origin],
      payload: { loyaltyObjects: [{ id }] } });
    return "https://pay.google.com/gp/v/save/" + jwt;
  }

  private async authorize(signal: AbortSignal) {
    const assertion = this.jwt({ aud: tokenEndpoint, scope });
    const response = await this.http(tokenEndpoint, {
      method: "POST", signal, redirect: "error", cache: "no-store",
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    });
    if (!response.ok) throw new WalletError("AUTH");
    const token = z.object({ access_token: z.string().min(1) }).safeParse(await response.json());
    if (!token.success) throw new WalletError("AUTH");
    return async (path: string, method: "GET" | "POST" | "PATCH", body?: object, accepted?: number,
      checkClass?: (value: { programName?: string; reviewStatus?: string }) => boolean) => {
      const result = await this.http(api + path, {
        method, signal, redirect: "error", cache: "no-store", body: JSON.stringify(body),
        headers: { Authorization: "Bearer " + token.data.access_token, "Content-Type": "application/json" },
      });
      if (method === "GET" && result.ok) {
        const resource = await result.json();
        if (path !== "loyaltyClass/" + resource.id || (checkClass && !checkClass(resource))) throw new WalletError("CONFIG");
        return true;
      }
      await result.body?.cancel();
      if (result.ok) return true;
      if (result.status === accepted) return false;
      if ([401, 403].includes(result.status)) throw new WalletError("AUTH");
      throw new WalletError(result.status >= 500 || result.status === 429 ? "REMOTE" : "INVALID");
    };
  }

  demoId(generation: string) {
    return this.issuer + ".cliyan_demo_" + generation;
  }

  async syncDemo(state: Snapshot, issued: boolean, signal: AbortSignal) {
    const send = await this.authorize(signal);
    const id = this.demoId(state.generation);
    const classId = this.issuer + ".cliyan_demo_v1";
    const { threshold, rewardLabel, merchantName } = state.design;
    const score = balance(threshold, state.step);
    const percent = Math.round(100 * score / threshold);
    const display = {
      loyaltyPoints: { label: ary.wallet.label, balance: { string: score + " / " + threshold } },
      heroImage: { sourceUri: { uri: "https://" + this.config.origin + "/brand/progress/" + percent + ".png" } },
    };
    if (!issued) {
      await send("loyaltyClass/" + classId, "GET", undefined, undefined,
        c => c.programName === "Cliyan · Démo" && c.reviewStatus === "APPROVED");
      const created = await send("loyaltyObject", "POST", {
        id, classId, state: "ACTIVE", accountName: "Démo · " + merchantName,
        validTimeInterval: { end: { date: new Date(state.expires).toISOString() } },
        disableExpirationNotification: true,
        textModulesData: [{ id: "demo", header: site.demo.label, body: merchantName + "\n" +
          ary.wallet.rule(points(threshold), rewardLabel) }],
        ...display,
      }, 409);
      if (created) return;
    }
    // Un conflit après une réponse perdue retrouve le même objet. Ne jamais prolonger sa validité.
    await send("loyaltyObject/" + id, "PATCH", display);
  }

  async syncDesign(design: WalletDesign, signal: AbortSignal) {
    const send = await this.authorize(signal);
    const id = this.issuer + ".dima_program_" + design.programId;
    const path = "loyaltyClass/" + id;
    const origin = "https://" + this.config.origin;
    const rows = profileRows(design.profile);
    const rule = design.ruleThreshold && design.ruleReward ? [{id:"rule", header:"كيفاش كتخدم الكارط",
      body:ary.wallet.rule(points(design.ruleThreshold),design.ruleReward)}] : [];
    const fields = {
      textModulesData: [...rule, ...rows.filter(row => !row.href).map(row => ({id:row.key,header:row.label,body:row.value}))],
      linksModuleData: { uris: rows.filter(row => row.href).map(row => ({id:row.key,description:row.label,uri:row.href})) },
      issuerName: design.merchantName, programName: design.title, reviewStatus: "UNDER_REVIEW",
      hexBackgroundColor: design.color,
      programLogo: { sourceUri: { uri: design.logoId ? origin + logoPath(design.logoId) : this.config.logo } },
    };
    if (!await send(path, "GET", undefined, 404)) {
      if (await send("loyaltyClass", "POST", { id, ...fields,
        heroImage: { sourceUri: { uri: origin + "/brand/aurora.png" } } }, 409)) return;
    }
    await send(path, "PATCH", fields);
  }

  async syncCard(card: WalletCard, qr: string, signal: AbortSignal) {
    const send = await this.authorize(signal);
    const id = card.externalId;
    const classId = this.issuer + ".dima_program_" + card.programId;
    const display = cardProgress(card.balance, card.threshold);
    const origin = "https://" + this.config.origin;
    const fields = {
      ...(card.memberId && { accountId: card.memberId }),
      ...(card.firstName && {accountName:card.firstName}),
      loyaltyPoints: { label: ary.wallet.label, balance: { string: display.counter } },
      barcode: { type: "QR_CODE", value: qr, alternateText: card.lookupCode },
      heroImage: { sourceUri: { uri: origin + stampPath(card.color, card.threshold, display.filled) } },
      textModulesData: [{ id: "reward", header: card.rewardLabel,
        body: display.next + "\n" + ary.card.gifts + " " + display.rewardsAvailable }],
    };
    const path = "loyaltyObject/" + id;
    // PATCH fusionne les champs. Effacer l'ancien entier uniquement sur les objets existants.
    const patch = { ...fields, accountName: card.firstName || null, loyaltyPoints: { ...fields.loyaltyPoints,
      balance: { int: null, ...fields.loyaltyPoints.balance } } };
    // PATCH absolu. Sur un rejeu après perte de réponse, réutiliser l'objet existant.
    if (await send(path, "PATCH", patch, 404)) return;
    const created = await send("loyaltyObject", "POST", { id, classId, state: "ACTIVE", ...fields }, 409);
    if (!created) await send(path, "PATCH", patch);
  }

  async deactivate(id: string, signal: AbortSignal) {
    const send = await this.authorize(signal);
    await send("loyaltyObject/" + id, "PATCH", { state: "INACTIVE" }, 404);
  }
}
