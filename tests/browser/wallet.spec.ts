import { expect, test } from "@playwright/test";
import { demo } from "../../prisma/demo";
import { ary } from "../../src/i18n/ary";

test("bannières publiques Wallet sans identifiant client", async ({ request }) => {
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
  await page.route("https://**", route => route.abort());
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
