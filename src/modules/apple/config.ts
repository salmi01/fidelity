import { createPrivateKey, X509Certificate, createHmac, timingSafeEqual, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

const g4 = "EA4757885538DD8CB59FF4556F676087D83C85E70902C122E42C0808B5BCE14C";
type Env = Record<string, string | undefined>;

export function appleConfig(env: Env, mode: "issue" | "demo" | "service" = "issue", now = Date.now()) {
  const enabled = env.APPLE_WALLET_ENABLED === "true";
  if (!enabled && !(mode === "service" && env.APPLE_WALLET_MAINTENANCE === "true")) return;
  if (mode === "demo" && env.APPLE_WALLET_DEMO_ENABLED !== "true") return;
  try {
    const origin = env.APP_ORIGIN!;
    const type = env.APPLE_PASS_TYPE_ID!;
    const team = env.APPLE_TEAM_ID!;
    const secret = env.APPLE_TOKEN_KEY!;
    const local = /^http:\/\/localhost:\d+$/.test(origin) && env.ISOLATED_BUILD === "1" && type === "pass.test.cliyan";
    // Une carte installable depuis le poste de développement ne doit jamais
    // demander à l'iPhone de joindre son propre localhost.
    const offline = !local && env.NODE_ENV === "development" &&
      /^http:\/\/localhost:\d+$/.test(origin) &&
      /^postgres(?:ql)?:\/\/[^/]+@127\.0\.0\.1:\d+\/dima_local$/.test(env.DATABASE_URL ?? "");
    if (offline && mode === "service") return;
    if ((!local && !offline && !origin.startsWith("https://")) || new URL(origin).origin !== origin ||
      !/^pass\.[a-zA-Z0-9.-]{2,200}$/.test(type) || !/^[A-Z0-9]{10}$/.test(team) ||
      !/^[a-f0-9]{64}$/.test(secret) || [env.CARD_QR_SIGNING_KEY,env.RATE_LIMIT_KEY].includes(secret)) return;
    const signer = new X509Certificate(Buffer.from(env.APPLE_CERT_DER!, "base64"));
    const chain = new X509Certificate(Buffer.from(env.APPLE_WWDR_DER!, "base64"));
    const key = createPrivateKey({ key: Buffer.from(env.APPLE_KEY_DER!, "base64"),
      format: "der", type: "pkcs8", passphrase: env.APPLE_KEY_PASSWORD || undefined });
    const subject = signer.subject.split("\n");
    if ((!local && chain.fingerprint256.replaceAll(":", "") !== g4) ||
      !chain.ca || signer.ca || !signer.checkIssued(chain) || !signer.verify(chain.publicKey) ||
      !subject.includes("UID=" + type) || !subject.includes("OU=" + team) ||
      !signer.checkPrivateKey(key) || key.asymmetricKeyType !== "rsa" ||
      (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048 ||
      [signer,chain].some(c => now < Date.parse(c.validFrom) || now >= Date.parse(c.validTo))) return;
    const scope = [origin,team,type].join("|");
    const derive = (label: string) => createHmac("sha256", Buffer.from(secret,"hex")).update(scope+"|"+label).digest();
    return { type, team, scope, local: local || offline, offline,
      url: (local ? "https://wallet.example.org" : origin) + "/api/apple",
      certificates: { signerCert: signer.toString(), wwdr: chain.toString(),
        signerKey: key.export({ type: "pkcs1", format: "pem" }).toString() },
      token: (serial: string) => derive("pass:"+serial).toString("base64url"),
      device: (id: string) => derive("device:"+id).toString("hex"),
      pushKey: derive("push") };
  } catch { return; }
}
export type Apple = NonNullable<ReturnType<typeof appleConfig>>;

export function authorized(config: Apple, serial: string, header: string | null) {
  const expected = Buffer.from("ApplePass " + config.token(serial));
  const received = Buffer.from(header ?? "");
  return expected.length === received.length && timingSafeEqual(expected,received);
}

export function seal(config: Apple, token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm",config.pushKey,iv);
  return Buffer.concat([iv,cipher.update(token),cipher.final(),cipher.getAuthTag()]).toString("base64");
}

export function unseal(config: Apple, encrypted: string) {
  const data = Buffer.from(encrypted,"base64");
  const cipher = createDecipheriv("aes-256-gcm",config.pushKey,data.subarray(0,12));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()]).toString();
}
