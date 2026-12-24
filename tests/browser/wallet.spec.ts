import "./apple";
import { expect, test } from "@playwright/test";
import { demo } from "../../prisma/demo";
import { ary } from "../../src/i18n/ary";
import { site } from "../../src/i18n/site";

test("démo Wallet, annulation, reprise, isolation et contrôle de la cible", async ({ page, context, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.route(/^https:\/\//, route => route.fulfill({ contentType: "text/html; charset=utf-8", body: "Google simulé" }));
  const path = "/api/demo";
  const headers = { Origin: process.env.APP_ORIGIN! };
  const command = { action: "open", generation: crypto.randomUUID(), version: 0, key: crypto.randomUUID() };
  expect((await request.post(path, { headers, data: command })).status()).toBe(401);
  expect((await request.post(path, { headers, data: { ...command, target: "other" } })).status()).toBe(422);
  expect((await request.post(path, { headers, data: { value: "x".repeat(2000) } })).status()).toBe(422);
  expect((await request.post(path, { headers: { Origin: "https://example.invalid" }, data: command })).status()).toBe(403);
  await page.goto("/");
  await page.getByLabel(site.demo.shop).fill("قهوة Atlas");
  const add = page.getByRole("button", { name: ary.wallet.add });
  const open = async () => {
    const leaving = page.waitForRequest(r => r.url().startsWith("https://pay.google.com/gp/v/save/"));
    await add.click();
    const jwt = (await leaving).url().split("/").at(-1)!;
    const id = JSON.parse(Buffer.from(jwt.split(".")[1]!, "base64url").toString()).payload.loyaltyObjects[0].id;
    expect(id).toMatch(/^123456789\.cliyan_demo_[a-f0-9-]+$/);
    await expect(page.getByText("Google simulé")).toBeVisible();
    await page.goBack();
    await expect(page.getByText(site.demo.linked)).toBeVisible();
    await expect(page.locator(".pass-heading")).toContainText("قهوة Atlas");
    return id;
  };
  const id = await open();
  const cookie = (await context.cookies()).find(c => c.name === "cliyan_demo")!;
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path });
  const saved = await page.evaluate(() => JSON.stringify(sessionStorage));
  expect(saved.includes(cookie.value) || saved.includes("pay.google.com")).toBe(false);
  const duplicate = context.waitForEvent("page");
  await page.evaluate(() => { window.open("/", "_blank"); });
  const tab = await duplicate;
  await expect(tab.getByText(site.demo.linked)).toBeVisible();
  const step = page.locator(".simulate");
  await step.dblclick();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow","8");
  await tab.locator(".simulate").click();
  await expect(tab.getByText(site.demo.stale)).toBeVisible();
  await expect(tab.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "8");
  await tab.close();
  await expect(add).toBeEnabled();
  expect(await open()).toBe(id);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow","8");
  await page.screenshot({ path: ".qa/brand/demo-wallet-390.png" });
  for (const count of [9,0,7]) {
    await step.press("Enter");
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow",String(count));
  }
  page.once("dialog", d => d.accept());
  await page.getByText(site.demo.end).click();
  await expect(page.getByLabel(site.demo.shop)).toHaveValue("قهوة Atlas");
  expect((await context.cookies()).some(c => c.name === "cliyan_demo")).toBe(false);
});

test("deux navigateurs séparés, quotas et retour web", async ({ browser }) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext(), browser.newContext()]);
  try {
    const path = new URL("/api/demo", process.env.APP_ORIGIN).href;
    const headers = { Origin: process.env.APP_ORIGIN! };
    const data = { action: "prepare", design: { merchantName: "Atlas", rewardLabel: "قهوة", color: "#123456",
      sector: "cafe", threshold: 9 }, step: 0 };
    const [one, two, third, extra] = contexts;
    const [a,b] = await Promise.all([one,two].map(ctx => ctx!.request.post(path, { data, headers })));
    const first = (await a!.json()).state;
    expect(a!.headers()["cache-control"]).toContain("no-store");
    expect(first.generation).not.toBe((await b!.json()).state.generation);
    const replay = { action: "visit", generation: first.generation, version: 0, key: crypto.randomUUID() };
    expect((await two!.request.post(path, { data: replay, headers })).status()).toBe(401);
    // Le test peut aussi être exécuté seul dans une fenêtre de quota vide.
    expect([200,429]).toContain((await extra!.request.post(path, { data, headers })).status());
    const page = await third!.newPage();
    await page.goto(process.env.APP_ORIGIN!);
    await page.getByRole("button", { name: ary.wallet.add }).click();
    await expect(page.getByText(site.demo.limited)).toBeVisible();
    await page.locator(".simulate").click();
    await expect(page.getByText(site.demo.one)).toBeVisible();
  } finally {
    await Promise.all(contexts.map(ctx => ctx.close()));
  }
});

test("bannières publiques Wallet sans identifiant client", async ({ request }) => {
  const logo = await request.get("/brand/google-wallet.png");
  expect(logo.headers()["content-type"]).toContain("image/png");
  const png = await logo.body();
  expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([1200,1200]);
  for (const value of [0, 20, 100]) {
    const image = await request.get("/brand/progress/" + value + ".png");
    expect(image.headers()["content-type"]).toContain("image/png");
    expect((await image.body()).readUInt32BE(16)).toBe(1440);
  }
  expect((await request.get("/brand/progress/101.png")).status()).toBe(404);
});

test("bouton officiel et émission depuis la seule session autorisée, HTTP Google simulé", async ({ page, request }) => {
  const origin = process.env.APP_ORIGIN!;
  await page.setViewportSize({ width: 320, height: 850 });
  await page.route(/^https:\/\//, route => route.abort());
  await page.goto("/join/" + demo[0].slug);
  await page.getByRole("button", { name: ary.card.join }).click();
  const button = page.getByRole("button", { name: ary.wallet.add });
  await expect(button).toBeVisible();
  await expect(page.getByText(ary.wallet.delay)).toBeVisible();
  await expect(button.locator("img")).toHaveJSProperty("naturalWidth", 312);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  const path = "/api/cards/" + id + "/wallet/google";
  const post = { data: {}, headers: { Origin: origin } };
  expect((await request.post(path, post)).status()).toBe(401);
  expect((await page.request.post(path, { data: {}, headers: { Origin: "https://example.invalid" } })).status()).toBe(403);
  expect((await page.request.post(path, { ...post, data: { balance: 100 } })).status()).toBe(422);
  const saved = page.waitForResponse(response => response.url().endsWith(path));
  const leaving = page.waitForRequest(req => req.url().startsWith("https://pay.google.com/gp/v/save/"));
  await button.click();
  const response = await saved;
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const jwt = (await leaving).url().split("/").at(-1)!;
  const claims = JSON.parse(Buffer.from(jwt.split(".")[1]!, "base64url").toString());
  expect(claims.payload).toEqual({ loyaltyObjects: [{ id: "123456789.dima_card_" + id }] });
});
