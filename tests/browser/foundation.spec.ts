import { sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { expect, test, type Page } from "@playwright/test";
import { demo } from "../../prisma/demo";
import { ary } from "../../src/i18n/ary";

const [a, b] = demo;
const origin = process.env.APP_ORIGIN!;
function session(sub: string, azp = origin, fva?: [number,number]) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (object: object) => Buffer.from(JSON.stringify(object)).toString("base64url");
  // Catégorie publique d'un jeton de session Clerk, distincte des modèles JWT et M2M.
  const header = encode({ alg: "RS256", typ: "JWT", kid: "local", cat: "cl_B7d4PD111AAA" });
  const payload = encode({
    sub, azp, fva, v: 2, sid: "sess_local", iss: "https://dima-test.clerk.accounts.dev",
    iat: now, exp: now + 60, nbf: now - 5, sts: "active",
  });
  const input = header + "." + payload;
  const signature = sign("RSA-SHA256", Buffer.from(input), process.env.TEST_SIGNING_KEY!);
  return { Authorization: "Bearer " + input + "." + signature.toString("base64url") };
}

test("session obligatoire et signature vérifiée par Clerk", async ({ request }) => {
  for (const headers of [{}, { Authorization: "Bearer invalid" }, session(a.owner, "https://invalid.example")]) {
    const response = await request.get("/api/merchants", { headers });
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ code: "UNAUTHENTICATED", requestId: expect.any(String) });
  }
});

test("OWNER et STAFF limités à leur commerce via HTTP", async ({ request }) => {
  for (const [actor, role, own, foreign] of [
    [a.owner, "OWNER", a, b], [a.staff, "STAFF", a, b], [b.staff, "STAFF", b, a],
  ] as const) {
    const headers = session(actor);
    const response = await request.get("/api/merchants/" + own.id, { headers });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ id: own.id, name: own.name, slug: own.slug, role, timezone: "Africa/Casablanca" });
    expect(response.headers()["cache-control"]).toContain("no-store");
    const denied = await request.get("/api/merchants/" + foreign.id, { headers });
    expect(denied.status()).toBe(404);
    expect(await denied.json()).toEqual({ code: "NOT_FOUND", requestId: expect.any(String) });
    const list = await request.get("/api/merchants", { headers });
    expect(JSON.stringify(await list.json())).not.toContain(foreign.id);
  }
});

test("origine, validation stricte, pilote et conflit", async ({ request }) => {
  const data = { name: "مقهى الورود", slug: "Cafe-Atlas" };
  const post = (actor: string, body: object, source = origin) =>
    request.post("/api/merchants", { headers: { ...session(actor), Origin: source }, data: body });
  expect((await post(a.owner, data, "https://other.test")).status()).toBe(403);
  expect((await post(a.owner, { ...data, role: "OWNER" })).status()).toBe(422);
  expect((await post(a.staff, data)).status()).toBe(403);
  const saved = await post(b.owner, data);
  expect(saved.status()).toBe(201);
  const merchant = await saved.json();
  expect(merchant).toMatchObject({ role: "OWNER", slug: "cafe-atlas" });
  expect((await post(b.owner, data)).status()).toBe(409);
  expect((await request.get("/api/merchants/" + merchant.id, { headers: session(a.owner) })).status()).toBe(404);
});

async function mobile(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("lang", "ary");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

for (const width of [320, 390]) {
  test("accueil, clavier, erreurs et page inconnue à " + width, async ({ page }) => {
    await page.route("https://**", (route) => route.abort());
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await mobile(page);
    expect((await page.locator("body").innerText()).replace("Café Atlas", "")).not.toMatch(/[a-zA-Z]/);
    await page.screenshot({ path: ".qa/home-" + width + ".png", fullPage: true });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: ary.signIn })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ary.signIn);
    await mobile(page);
    await page.getByLabel(ary.email).fill("invalid");
    await page.keyboard.press("Enter");
    await expect(page.locator("form").getByRole("alert")).toHaveText(ary.emailError);
    await page.getByRole("link", { name: ary.signUp }).click();
    await expect(page.getByRole("heading")).toHaveText(ary.signUp);
    await expect(page.locator('a[href="/privacy"]')).toBeVisible();
    await expect(page.locator('a[href="/terms"]')).toBeVisible();
    await expect(page.locator('a[href="/contact"]')).toBeVisible();
    await page.screenshot({ path: ".qa/brand/signup-" + width + ".png", fullPage: true });
    await mobile(page);
    await expect(page.locator("body")).not.toContainText(/[a-zA-Z]/, { useInnerText: true });
    await page.goto("/absente");
    await expect(page.getByRole("heading")).toHaveText(ary.notFound);
    await expect(page.locator("body")).not.toContainText(/[a-zA-Z]/, { useInnerText: true });
  });

  test("espace privé et nom mixte à " + width, async ({ page }) => {
    await page.route("https://**", (route) => route.abort());
    await page.setViewportSize({ width, height: 844 });
    await page.setExtraHTTPHeaders(session(a.owner));
    await page.goto("/app");
    await expect(page.getByText(a.name)).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator(".brand img")).toHaveAttribute("alt", "Cliyan");
    await expect(page.getByLabel(ary.accountId)).toHaveValue(a.owner);
    await expect(page.getByText(b.name)).toHaveCount(0);
    await mobile(page);
    await page.getByRole("button", { name: ary.create }).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText(ary.nameError);
    await page.getByText(a.name).click();
    await expect(page.locator("h1 bdi")).toHaveAttribute("dir", "auto");
    await expect(page.getByText(a.slug)).toHaveAttribute("dir", "ltr");
    await mobile(page);
    await page.goto("/app/" + b.id);
    await expect(page.getByText(ary.notFound)).toBeVisible();
    await expect(page.getByText(b.name)).toHaveCount(0);
  });
}

test("accueil grand écran", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/");
  await mobile(page);
  await page.screenshot({ path: ".qa/home-desktop.png", fullPage: true });
});

function decode(png: Buffer) {
  const { data, width, height } = PNG.sync.read(png);
  const result = jsQR(new Uint8ClampedArray(data), width, height);
  if (!result) throw new Error("QR illisible");
  return result.data;
}

const fields = { title: "كارط النخيل", rewardLabel: "قهوة فابور", threshold: 10, color: "#006555", revision: 0 };
const program = (id: string) => "/api/merchants/" + id + "/program";

test("programme en brouillon et contrôle des rôles", async ({ request }) => {
  const headers = { ...session(a.staff), Origin: origin };
  expect((await request.get(program(a.id), { headers })).status()).toBe(200);
  expect((await request.patch(program(a.id), { data: fields, headers })).status()).toBe(403);
  expect((await request.post(program(a.id) + "/activate", { data: fields, headers })).status()).toBe(403);
  expect((await request.patch(program(b.id), { data: fields, headers })).status()).toBe(404);
  expect((await request.post("/api/join/" + a.slug, { data: {}, headers: { Origin: origin } })).status()).toBe(404);
  expect((await request.patch(program(a.id), { data: { threshold: 200 },
    headers: { ...session(a.owner), Origin: origin } })).status()).toBe(422);
});

test("configuration, affiche, deux commerces, récupération et session limitée", async ({ page, browser, request }) => {
  test.setTimeout(100000);
  await page.route("https://**", (route) => route.abort());
  await page.setExtraHTTPHeaders(session(a.owner));
  await page.goto("/app/" + a.id);
  await expect(page.locator("#title")).toBeVisible();
  await page.screenshot({ path: ".qa/editor.png", fullPage: true });
  await page.setViewportSize({ width: 320, height: 844 });
  await mobile(page);
  await page.locator("#title").fill(fields.title);
  await page.locator("#reward").fill(fields.rewardLabel);
  await page.getByRole("button", { name: ary.program.colors[1], exact: true }).click();
  await page.locator("#threshold").fill("1");
  await page.getByRole("button", { name: ary.program.review }).click();
  await expect(page.locator("form [role=alert]")).toHaveText(ary.program.invalid);
  await page.locator("#threshold").fill("10");
  await expect(page.locator(".stage h2 bdi")).toHaveText(fields.title);
  await page.getByRole("button", { name: ary.program.draftSave }).click();
  await expect(page.getByText(ary.program.saved)).toBeVisible();
  await page.reload();
  await expect(page.locator("#reward")).toHaveValue(fields.rewardLabel);
  await page.getByRole("button", { name: ary.program.review }).click();
  await expect(page.getByText(ary.program.fixed)).toBeVisible();
  await page.getByRole("button", { name: ary.program.activate }).click();
  await expect(page.locator("#reward")).toBeDisabled();
  await expect(page.locator("#threshold")).toBeDisabled();
  await mobile(page);
  const url = origin + "/join/" + a.slug;
  expect(decode(await page.locator(".poster canvas").screenshot())).toBe(url);
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: ary.poster.download }).click();
  const poster = readFileSync(await (await file).path());
  expect(decode(poster)).toBe(url);
  writeFileSync(".qa/brand/poster-download.png", poster);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".poster")).toBeVisible();
  await expect(page.locator(".settings:visible")).toHaveCount(0);
  await page.setViewportSize({ width: 794, height: 1123 });
  await expect(page.locator(".poster img")).toHaveAttribute("alt", "Cliyan");
  await expect(page.locator(".poster img")).toHaveAttribute("src", "/brand/green.webp");
  await expect(page.locator(".poster > strong bdi")).toHaveCSS("direction", "ltr");
  await page.screenshot({ path: ".qa/brand/poster.png", fullPage: true });
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize({ width: 1350, height: 940 });
  await page.screenshot({ path: ".qa/active.png", fullPage: true });

  const owner = { ...session(a.owner), Origin: origin };
  const { revision } = await (await request.get(program(a.id), { headers: owner })).json();
  expect((await request.patch(program(a.id), { headers: owner, data: { threshold: 5, revision } })).status()).toBe(409);
  expect((await request.patch(program(a.id), { headers: owner, data: { title: "قهوة النخيل", revision } })).status()).toBe(200);
  const body = { headers: { ...session(b.owner), Origin: origin },
    data: { ...fields, title: "كارط الياسمين", threshold: 8, rewardLabel: "كرواصة", color: "#AB315E" } };
  expect((await request.patch(program(b.id), body)).status()).toBe(200);
  body.data.revision = 1;
  expect((await request.post(program(b.id) + "/activate", body)).status()).toBe(200);
  const client = await browser.newContext({ locale: "fr-FR", viewport: { width: 390, height: 844 } });
  const first = await client.newPage();
  const calls: string[] = [];
  first.on("request", (req) => calls.push(req.url()));
  await first.goto(url);
  await mobile(first);
  await expect(first.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(first.locator('a[href="/privacy"]')).toBeVisible();
  await expect(first.locator('a[href="/terms"]')).toBeVisible();
  expect(calls.some((u) => u.includes("/api/join/"))).toBe(false);
  await first.screenshot({ path: ".qa/join.png", fullPage: true });
  await first.getByRole("button", { name: ary.card.join }).click();
  await expect(first.locator(".personal")).toBeVisible();
  await mobile(first);
  await expect(first.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const privatePath = new URL(first.url()).pathname;
  expect(new URL(first.url()).hash).toBe("");
  await first.screenshot({ path: ".qa/pass.png", fullPage: true });
  const qrRatio = await first.locator(".personal").evaluate(button =>
    button.clientWidth / button.closest(".pass")!.clientWidth);
  expect(qrRatio).toBeGreaterThanOrEqual(0.75);
  const qr = decode(await first.locator(".personal svg").first().screenshot());
  expect(qr.startsWith("dima.1.")).toBe(true);
  await expect(first.locator(".pass-numbers bdi")).toHaveText("0/10");
  await first.getByText(ary.card.keep).click();
  const link = await first.getByLabel(ary.card.link, { exact: true }).inputValue();
  const secret = link.split("#recover=")[1]!;
  expect(secret.length).toBe(43);
  expect(qr.includes(secret) || calls.some((u) => u.includes(secret))).toBe(false);
  expect(await first.evaluate(() => JSON.stringify(localStorage).includes("recover"))).toBe(false);
  const [cookie] = await client.cookies(origin + "/api" + privatePath.replace("/card/", "/cards/"));
  const api = privatePath.replace("/card/", "/api/cards/");
  expect(cookie && cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax" && cookie.path === api).toBe(true);
  expect(await client.cookies(origin + "/api/merchants")).toHaveLength(0);
  expect((await request.get(api)).status()).toBe(401);
  const raw = await request.get(privatePath);
  expect((await raw.text()).includes(qr)).toBe(false);
  expect((await client.request.get(api)).headers()["cache-control"]).toContain("no-store");
  await expect(first.getByRole("button", { name: ary.wallet.add })).toHaveCount(0);
  expect((await client.request.post(api + "/wallet/google", { data: {}, headers: { Origin: origin } })).status()).toBe(404);
  await first.getByRole("button", { name: ary.card.present }).click();
  await expect(first.getByRole("dialog")).toBeVisible();
  await first.keyboard.press("Escape");
  await first.setViewportSize({ width: 320, height: 840 });
  await first.goto(origin + "/join/" + b.slug);
  await first.getByRole("button", { name: ary.card.join }).click();
  await expect(first.locator(".personal")).toBeVisible();
  await expect(first.locator(".pass-numbers bdi")).toHaveText("0/8");
  await mobile(first);
  const secondPath = new URL(first.url()).pathname;
  expect(secondPath).not.toBe(privatePath);
  await first.goto(url);
  await first.getByRole("button", { name: ary.card.join }).click();
  await expect(first.locator(".personal")).toBeVisible();
  expect(new URL(first.url()).pathname).toBe(privatePath);
  expect(calls.filter((u) => u.includes("/api/join/")).length).toBe(2);
  const other = await browser.newContext({ locale: "fr-FR", viewport: { width: 320, height: 820 } });
  const restored = await other.newPage();
  await restored.goto(link);
  await expect(restored.locator(".personal")).toBeVisible();
  await mobile(restored);
  expect(new URL(restored.url()).hash).toBe("");
  expect(decode(await restored.locator(".personal svg").first().screenshot()) === qr).toBe(true);
  expect((await other.request.get(secondPath.replace("/card/", "/api/cards/"))).status()).toBe(401);
  await restored.getByRole("button", { name: ary.card.refresh }).click();
  await expect(restored.getByText(ary.card.refreshed)).toBeVisible();
  await other.close();
  await client.close();
});

test("caisse RTL, QR image, secours, réponse perdue, dix visites, cadeau et correction", async ({ page, request, browser }) => {
  test.setTimeout(100000);
  const t = ary.scan;
  const customer = await browser.newPage({ locale: "fr-FR" });
  await customer.goto(origin + "/join/" + a.slug);
  await customer.getByRole("button", { name: ary.card.join }).click();
  const png = await customer.locator(".personal svg").first().screenshot();
  const code = await customer.locator(".manual:visible").innerText();
  const qr = decode(png);
  const endpoint = "/api/merchants/" + a.id;
  const staff = { ...session(a.staff), Origin: origin };
  const scanned = await request.post(endpoint + "/scan", { data: { qr }, headers: staff });
  expect(scanned.status()).toBe(200);
  const { cardId } = await scanned.json();
  expect((await request.post(endpoint + "/scan", { data: { qr }, headers: { ...session(b.owner), Origin: origin } })).status()).toBe(404);
  expect((await request.post(endpoint + "/operations", { data: { kind: "EARN", expectedVersion: 0, cardId },
    headers: staff })).status()).toBe(422);
  await page.route("https://**", route => route.abort());
  await page.addInitScript(() => Object.defineProperty(navigator, "mediaDevices", {
    value: { getUserMedia: () => Promise.reject(new Error()) },
  }));
  await page.setExtraHTTPHeaders(session(a.owner));
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/app/" + a.id + "/scan");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const balance = (value: number) => expect(page.locator(".checkout-balance strong bdi")).toHaveText(value + "/10");
  await mobile(page);
  await click(t.start);
  await expect(page.getByText(t.unavailable)).toBeVisible();
  await page.locator("input[type=file]").setInputFiles({ name: "qr.png", mimeType: "image/png", buffer: png });
  await balance(0);
  await click(t.next);
  await page.evaluate(async data => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(10);
      const track = stream.getVideoTracks()[0]!;
      const stop = track.stop.bind(track);
      const frames = window.setInterval(() => canvas.getContext("2d")!.drawImage(img, 0, 0), 100);
      track.stop = () => {
        clearInterval(frames);
        stop();
        document.body.dataset.camera = track.readyState;
      };
      return stream;
    };
  }, png.toString("base64"));
  await click(t.start);
  await balance(0);
  await expect(page.locator("body")).toHaveAttribute("data-camera", "ended");
  await click(t.next);
  await page.getByLabel(t.manual).fill(code);
  await page.keyboard.press("Enter");
  await balance(0);
  await mobile(page);
  const keys: string[] = [];
  await page.route("**/operations", async route => {
    keys.push(route.request().headers()["idempotency-key"]!);
    if (keys.length === 1) {
      const saved = await route.fetch();
      expect(saved.status()).toBe(200);
      await route.abort();
    } else await route.continue();
  });
  await click(t.earn);
  await expect(page.getByText(ary.card.offline)).toBeVisible();
  await page.reload();
  await click(ary.retry);
  await balance(1);
  expect(keys[0]).toBe(keys[1]);
  await page.setViewportSize({ width: 390, height: 844 });
  for (let n = 2; n <= 10; n++) {
    await click(t.earn);
    await click(t.again);
    await balance(n);
  }
  await mobile(page);
  await page.screenshot({ path: ".qa/caisse.png", fullPage: true });
  await click(t.redeem);
  await click(ary.back);
  await balance(10);
  await click(t.redeem);
  await click(t.yes);
  await balance(0);
  await customer.getByRole("button", { name: ary.card.refresh }).click();
  await expect(customer.getByText(ary.card.refreshed)).toBeVisible();
  await expect(customer.locator(".pass-numbers bdi")).toHaveText("0/10");
  await page.getByText(t.history).click();
  const stamp = page.locator(".entry small").first();
  await expect(stamp).toHaveText(/^\d{2}\/\d{2}\/\d{4} · \d{2}:\d{2}:\d{2} · #11$/);
  await expect(stamp).toHaveCSS("direction", "ltr");
  await page.setViewportSize({ width: 320, height: 844 });
  await mobile(page);
  await page.locator(".entry").first().screenshot({ path: ".qa/history-date.png" });
  await click(t.older);
  await expect(page.locator(".entry")).toHaveCount(10);
  await page.getByRole("button", { name: t.reverse, exact: true }).first().click();
  await expect(page.locator(".check-confirm time")).toHaveCSS("direction", "ltr");
  await page.getByLabel(t.reason).fill("خطأ فالكاشي");
  await click(t.reverseConfirm);
  await balance(10);
  await customer.close();
});

test("équipe, invitation privée, révocation immédiate et blocage sur mobile", async ({ page, browser, request }) => {
  test.setTimeout(90000);
  const shop = "/app/" + a.id;
  const api = "/api/merchants/" + a.id;
  const t = ary.team;
  const d = ary.dashboard;
  const user = "user_newCashier";
  const staff = { ...session(user), Origin: origin };
  await page.setViewportSize({ width: 320, height: 840 });
  await page.route("https://**", route => route.abort());
  await page.setExtraHTTPHeaders(session(a.owner));
  await page.goto(shop);
  await expect(page.getByText(d.title)).toBeVisible();
  await mobile(page);
  await page.screenshot({ path: ".qa/dashboard.png", fullPage: true });
  for (const width of [360, 390, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
    await mobile(page);
    await expect(page.locator(".badge.live")).toHaveText(ary.program.active);
    await expect(page.getByRole("link", { name: ary.scan.title })).toBeInViewport();
    await expect(page.getByLabel(d.day)).toBeVisible();
    await expect(page.getByLabel(d.day)).toBeEnabled();
    await expect(page.getByRole("button", { name: d.update })).toBeEnabled();
    await expect(page.locator(".metrics > div")).toHaveCount(3);
    await expect(page.locator(".metrics > div").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator(".metrics > div").last()).toBeInViewport({ ratio: 1 });
    await expect(page.locator("h1 bdi")).toHaveText(a.name);
    await expect(page.locator(".header .wordmark")).toHaveAttribute("src", "/brand/green.webp");
    await page.screenshot({ path: ".qa/brand/dashboard-" + width + ".png" });
  }
  await page.setViewportSize({ width: 320, height: 840 });
  await page.getByRole("link", { name: t.title }).click();
  await page.getByRole("button", { name: t.create }).click();
  const url = await page.locator("#invitation").inputValue();
  await expect(page.locator(".manage-row time").first()).toHaveText(/^\d{2}\/\d{2}\/\d{4} · \d{2}:\d{2}$/);
  expect(new URL(url).origin === origin).toBe(true);
  expect(new URL(url).search).toBe("");
  const secret = new URL(url).hash.slice("#token=".length);
  expect(secret.length).toBe(43);
  await mobile(page);
  const guest = await browser.newPage({ locale: "fr-FR", viewport: { width: 390, height: 844 } });
  await guest.route("https://**", route => route.abort());
  let leaked = false;
  guest.on("request", req => { if (req.url().includes(secret)) leaked = true; });
  await guest.goto(url);
  await expect(guest.getByText(t.login)).toBeVisible();
  expect(new URL(guest.url()).hash).toBe("");
  await guest.getByRole("link", { name: ary.signIn }).click();
  await expect(guest.getByLabel(ary.email)).toBeVisible();
  await guest.setExtraHTTPHeaders(session(user));
  await guest.goto(origin + "/invite");
  await expect(guest.getByText(a.name)).toBeVisible();
  await mobile(guest);
  await guest.getByRole("button", { name: t.accept }).click();
  await expect(guest.getByRole("link", { name: ary.scan.title })).toBeVisible();
  await expect(guest.getByText(d.title)).toHaveCount(0);
  expect(leaked).toBe(false);
  expect((await request.post("/api/invitations/accept", { headers: staff, data: { token: secret } })).status()).toBe(404);
  for (const path of ["/summary", "/operations"]) {
    expect((await request.get(api + path, { headers: staff })).status()).toBe(403);
  }
  expect((await request.post(api + "/invitations", { headers: staff, data: {} })).status()).toBe(403);
  const client = await browser.newPage();
  await client.goto(origin + "/join/" + a.slug);
  await client.getByRole("button", { name: ary.card.join }).click();
  const lookupCode = await client.locator(".manual:visible").innerText();
  const scan = () => request.post(api + "/scan", { headers: staff, data: { lookupCode } });
  const found = await scan();
  expect(found.status()).toBe(200);
  const { cardId } = await found.json();
  const block = api + "/cards/" + cardId + "/block";
  expect((await request.post(block, { headers: staff, data: { reason: "خطأ" } })).status()).toBe(403);
  await page.reload();
  await page.locator(".manage-row").filter({ hasText: user }).getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: t.remove }).click();
  await expect(page.getByText(t.done)).toBeVisible();
  expect((await scan()).status()).toBe(404);
  expect((await request.post(api + "/operations", { headers: { ...staff, "Idempotency-Key": crypto.randomUUID() },
    data: { cardId, expectedVersion: 0, kind: "EARN" } })).status()).toBe(404);
  await page.goto(shop);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: d.issued }).click();
  await page.locator(".manage-row").filter({ hasText: lookupCode.slice(-4) }).getByRole("button").click();
  await page.getByRole("button", { name: d.confirm }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(ary.errors.INVALID_INPUT);
  await page.getByLabel(d.reason).fill("ضاعت");
  await page.getByRole("button", { name: d.confirm }).click();
  await expect(page.getByText(d.done)).toBeVisible();
  await mobile(page);
  expect((await client.request.get(origin + "/api/cards/" + cardId)).status()).toBe(401);
  await client.close();
  await guest.close();
});

test("rejette les origines étrangères et limite les récupérations invalides", async ({ request }) => {
  const url = "/api/cards/recover";
  const data = { token: "a".repeat(43) };
  expect((await request.post(url, { data, headers: { Origin: "https://example.org" } })).status()).toBe(403);
  let limited = false;
  for (let i = 0; i < 22; i++) {
    const res = await request.post(url, { data, headers: { Origin: origin, "X-Forwarded-For": "127.0.0." + i } });
    if (res.status() === 429) { limited = true; break; }
    expect(res.status()).toBe(404);
  }
  expect(limited).toBe(true);
});

test("modèles, logo privé puis public, conflit visible et aperçu à 360 et 1366 px", async ({page, request}) => {
  test.setTimeout(90000);
  const t = ary.program;
  const art = await request.get("/brand/stamps/v1-006555-10-3.png");
  expect(art.ok()).toBe(true);
  expect(art.headers()["cache-control"]).toContain("immutable");
  expect(art.headers()["content-type"]).toBe("image/png");
  expect((await request.get("/brand/stamps/v1-006555-10-11.png")).status()).toBe(404);
  const headers = { ...session(a.owner), Origin: origin };
  const shop = await (await request.post("/api/merchants", { headers, data: { name: "Café أطلس" } })).json();
  const endpoint = program(shop.id);
  const read = async () => (await request.get(endpoint, { headers })).json();
  await page.route("https://**", route => route.abort());
  await page.setExtraHTTPHeaders(session(a.owner));
  await page.setViewportSize({width:360,height:800});
  await page.goto("/app/" + shop.id);
  const click = (name:string) => page.getByRole("button", { name, exact:true }).click();
  const mutations:string[] = [];
  page.on("request", req => {
    const url = new URL(req.url());
    if ((url.origin === origin && url.pathname.startsWith("/api/") && req.method() !== "GET") ||
      /wallet|googleapis/i.test(url.hostname + url.pathname)) mutations.push(req.method() + " " + url.pathname);
  });
  await click(t.sectors.cafe);
  await expect(page.locator("#threshold")).toHaveValue("9");
  await expect(page.locator("#reward")).toHaveValue(t.suggestions.cafe);
  await page.locator("#hex").fill("#623D25");
  await page.locator("#logo").setInputFiles("public/brand/icon-192.png");
  await expect(page.locator(".stage .shop-logo")).toBeVisible();
  await click(t.sectors.snack);
  await click(t.keepRules);
  await expect(page.locator("#threshold")).toHaveValue("9");
  await click(t.sectors.cafe);
  await click(t.useRules);
  await page.locator("#hex").fill("#623D25");
  for (const name of ["Google Wallet","Apple Wallet",t.web]) await click(name);
  await click(t.samples[0]);
  await expect(page.locator(".pass-numbers bdi")).toHaveText("0/9");
  await click(t.samples[2]);
  await expect(page.getByText(ary.card.available)).toBeVisible();
  await click(t.samples[1]);
  expect(mutations).toEqual([]);
  expect((await read()).revision).toBe(0);
  await mobile(page);
  await click(t.draftSave);
  await expect(page.getByText(t.saved)).toBeVisible();
  const draft = await read();
  expect(draft).toMatchObject({ revision:1, status:"DRAFT", color:"#623D25", sector:"cafe", icon:"cup" });
  const image = "/brand/logos/" + draft.logoId + ".png";
  expect((await request.get(image)).status()).toBe(404);
  expect((await request.get(endpoint+"/logo",{headers:session(b.owner)})).status()).toBe(404);
  await page.reload();
  await expect(page.locator("#hex")).toHaveValue("#623D25");
  await expect.poll(() => page.locator(".stage img").evaluate((img:HTMLImageElement) => img.naturalWidth)).toBe(672);
  await page.evaluate(() => window.scrollTo(0,0));
  await page.screenshot({path:".qa/lot03-mobile.png",fullPage:true});
  await page.getByRole("link",{name:t.previewTitle}).click();
  await expect(page.locator(".stage")).toBeInViewport();
  await page.locator(".stage").screenshot({path:".qa/lot03-preview.png"});
  await page.setViewportSize({width:1366,height:950});
  await mobile(page);
  await page.evaluate(() => window.scrollTo(0,0));
  await page.screenshot({path:".qa/lot03-desktop.png"});
  await click(t.review);
  expect((await request.patch(endpoint, { headers, data:{revision:1,icon:"gift"} })).status()).toBe(200);
  await click(t.activate);
  await expect(page.locator("#designer").getByRole("alert")).toHaveText(ary.errors.PROGRAM_CHANGED);
  expect((await read()).status).toBe("DRAFT");
  await click(t.reload);
  await expect(page.locator(".stamp-options [aria-pressed=true]")).toHaveAttribute("aria-label",t.stamps.gift);
  await click(t.stamps.cup);
  await click(t.review);
  await expect(page.locator("dialog[open]")).toContainText(t.suggestions.cafe);
  await click(t.activate);
  await expect(page.locator("#threshold")).toBeDisabled();
  await expect(page.getByText(t.sync.DISABLED)).toBeVisible();
  expect((await request.get(image)).headers()["content-type"]).toBe("image/png");
  await click(t.sectors.barber);
  await expect(page.locator("#threshold")).toHaveValue("9");
  await expect(page.locator("#reward")).toHaveValue(t.suggestions.cafe);
  await click(t.cancel);
  await expect(page.locator("#hex")).toHaveValue("#623D25");
  await click(t.reset);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button",{name:t.reset}).click();
  await expect(page.locator(".stage .shop-logo")).toHaveCount(0);
  await expect(page.locator("#threshold")).toHaveValue("9");
  await expect(page.locator("#reward")).toHaveValue(t.suggestions.cafe);
  await click(t.cancel);
  await expect(page.locator(".stage .shop-logo")).toBeVisible();
  await page.setViewportSize({width:360,height:800});
  await page.locator(".shop-profile summary").click();
  await page.locator("#shop-hours").fill("8–18");
  await page.locator("#shop-hours").locator("..").getByRole("checkbox").check();
  await page.locator("#shop-phone").fill("0600000001");
  await expect(page.locator(".stage .shop-details")).toContainText("8–18");
  await page.locator(".shop-profile").getByRole("button",{name:t.save}).click();
  await expect(page.locator(".shop-profile [role=status]")).toHaveText(t.saved);
  await page.goto("/join/" + shop.slug);
  await page.locator("#given-name").fill("نور");
  await expect(page.locator(".shop-logo")).toBeVisible();
  await expect(page.locator(".pass")).toHaveCSS("background-color","rgb(98, 61, 37)");
  await mobile(page);
  await page.screenshot({path:".qa/lot03-join.png",fullPage:true});
  await click(ary.card.join);
  await expect(page.getByText("نور",{exact:true})).toBeVisible();
  const details = page.getByText("بدّل ولا مسح السّمية",{exact:true});
  await details.click();
  await page.locator('input[name="firstName"]').fill("");
  await page.locator("main form").filter({has:page.locator('input[name="firstName"]')}).getByRole("button").click();
  await expect(page.getByText("نور",{exact:true})).toHaveCount(0);
  await expect(page.getByText("8–18",{exact:true})).toBeVisible();
  await expect(page.locator("main")).not.toContainText("0600000001");
  await expect(page.locator(".personal")).toBeVisible();
  await expect(page.locator(".shop-logo")).toBeVisible();
  await mobile(page);
  expect(decode(await page.locator(".personal svg").first().screenshot())).toMatch(/^dima\.1\./);
});

test("repli sans logo, titre mixte, grand seuil et couleur claire à 360 px", async ({request,page}) => {
  const headers = { ...session(a.owner), Origin:origin };
  const shop = await (await request.post("/api/merchants", {headers,data:{name:"متجر Atlas"}})).json();
  const path = program(shop.id);
  const data = { title:"كارط Atlas" + "a".repeat(45), color:"#fffEF2", rewardLabel:"هدية", threshold:100 };
  expect((await request.patch(path,{headers,data:{...data,revision:0}})).status()).toBe(200);
  expect((await request.post(path+"/activate",{headers,data:{...data,revision:1}})).status()).toBe(200);
  await page.setViewportSize({width:360,height:800});
  await page.goto("/join/"+shop.slug);
  await page.getByRole("button",{name:ary.card.join}).click();
  await expect(page.locator(".meter")).toBeVisible();
  await expect(page.locator(".pass h2")).toHaveText(data.title);
  await expect(page.locator(".pass")).toHaveCSS("color","rgb(0, 0, 0)");
  await expect(page.locator(".pass-numbers bdi")).toHaveText("0/100");
  await mobile(page);
  expect(await page.locator(".pass").evaluate(el => el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.locator(".pass").screenshot({path:".qa/lot03-100.png",maskColor:"#dfE7E2",
    mask:[page.locator(".personal"),page.locator(".pass .manual")]});
});

test("Liste administrateur, pilotage, session ouverte et administration mobile",async ({request,page})=>{
 const admin=session("user_platformAdmin");
 const target="user_noShop";
 const body={kind:"pilot",target,enabled:true,reason:"Essai en boutique"};
 for(const headers of [{},session(a.owner,origin,[1,0]),session(a.staff,origin,[1,0]),session("user_platformAdmin2")]){
   expect([401,403]).toContain((await request.get("/api/admin?section=users",{headers})).status());
   expect([401,403]).toContain((await request.post("/api/admin",{headers:{...headers,Origin:origin},data:body})).status());
 }
 const deniedPage=await request.get("/admin?section=users",{headers:session(a.owner)});
 expect(await deniedPage.text()).not.toContain(target);
 const post=(data:object)=>request.post("/api/admin",{headers:{...admin,Origin:origin},data});
 expect((await request.post("/api/admin",{headers:{...admin,Origin:"https://other.example"},data:body})).status()).toBe(403);
 expect((await post({...body,role:"OWNER"})).status()).toBe(422);
 const users=await request.get("/api/admin?section=users",{headers:admin});
 expect(users.status()).toBe(200);
 const json=await users.json();
 expect(json.rows.find((u:{id:string})=>u.id===target)).toMatchObject({memberships:[]});
 expect(users.headers()["cache-control"]).toContain("no-store");
 await page.setExtraHTTPHeaders(admin);
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:820});
  await page.goto("/admin");
  await expect(page.getByText("Évolution quotidienne")).toBeVisible();
  await page.screenshot({path:".qa/admin-"+width+".png",fullPage:true});
  await page.goto("/admin?section=users");
  await expect(page.getByText("En attente").first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 expect((await post(body)).status()).toBe(200);
 const headers={...session(target),Origin:origin};
 const open=()=>request.post("/api/merchants",{headers,data:{name:"Test limite"}});
 const created=await Promise.all([open(),open()]);
 expect(created.map(r=>r.status()).sort()).toEqual([201,403]);
 const id=(await created.find(r=>r.ok())!.json()).id;
 expect((await post({...body,enabled:false})).status()).toBe(200);
 const read=()=>request.get("/api/merchants/"+id,{headers});
 expect((await read()).status()).toBe(200);
 expect((await post({...body,kind:"suspend"})).status()).toBe(200);
 expect((await read()).status()).toBe(403);
 expect((await post({...body,kind:"suspend",enabled:false})).status()).toBe(200);
 expect((await post({kind:"note",target:id,body:"Note strictement interne",reason:"Contrôle"})).status()).toBe(200);
 expect(await (await read()).text()).not.toContain("strictement interne");
 await page.goto("/admin?section=shops&shop="+id);
 await expect(page.getByText("Note strictement interne")).toBeVisible();
 await page.setViewportSize({width:390,height:830});
 await page.goto("/admin?section=subscriptions&shop="+id);
 await page.getByRole("button",{name:"Encaisser"}).click();
 await page.getByLabel("Montant encaissé en MAD").fill("245,50");
 await page.getByLabel("Motif sans donnée sensible").fill("Essai versement");
 await page.getByRole("button",{name:"Vérifier"}).click();
 await expect(page.getByText("Récapitulatif")).toBeVisible();
 await page.getByRole("button",{name:"Confirmer"}).click();
 await expect(page.getByText(/Dernier paiement 245/)).toBeVisible();
 await page.goto("/admin?section=payments&shop="+id);
 await expect(page.getByText(/Net encaissé · 245/)).toBeVisible();
 await page.getByRole("button",{name:"Corriger"}).click();
 await page.getByLabel(/Restaurer les conditions/).check();
 await page.getByLabel("Motif sans donnée sensible").fill("Erreur de saisie");
 await page.getByRole("button",{name:"Vérifier"}).click();
 await page.getByRole("button",{name:"Confirmer"}).click();
 await expect(page.getByText(/Net encaissé · 0/)).toBeVisible();
 const entries=await request.get("/api/admin?section=history&q="+id,{headers:admin});
 expect((await entries.json()).rows.map((r:{action:string})=>r.action)).toEqual(["correct","payment","note"]);
 await page.goto("/admin?section=history&q="+id);
 await expect(page.getByText("Erreur de saisie")).toBeVisible();
 const disable={kind:"shop",target:a.id,enabled:false,reason:"Test de suspension"};
 expect((await post(disable)).status()).toBe(200);
 try{
  const endpoint="/api/merchants/"+a.id;
  for(const actor of [a.owner,a.staff]){
   const denied=await request.patch(endpoint+"/program",{headers:{...session(actor),Origin:origin},
     data:{title:"Autre",revision:3}});
   expect([403,404]).toContain(denied.status());
   const reply=await request.post(endpoint+"/operations",{headers:{...session(actor),Origin:origin,"Idempotency-Key":crypto.randomUUID()},
     data:{kind:"EARN",cardId:crypto.randomUUID(),expectedVersion:0}});
   expect(reply.status()).toBe(403);
   expect((await reply.json()).code).toBe("SHOP_RESTRICTED");
  }
  await page.setExtraHTTPHeaders(session(a.owner));
  await page.goto("/app/"+a.id);
  await expect(page.getByText(ary.errors.SHOP_RESTRICTED,{exact:false})).toBeVisible();
  await mobile(page);
  expect(await page.locator("body").innerText()).not.toContain(disable.reason);
 }finally{ expect((await post({...disable,enabled:true})).status()).toBe(200) }
});
