import { sign } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { demo } from "../../prisma/demo";
import { ary } from "../../src/i18n/ary";

const [a, b] = demo;
const origin = process.env.APP_ORIGIN!;
function session(sub: string, azp = origin) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (object: object) => Buffer.from(JSON.stringify(object)).toString("base64url");
  // Catégorie publique d'un jeton de session Clerk, distincte des modèles JWT et M2M.
  const header = encode({ alg: "RS256", typ: "JWT", kid: "local", cat: "cl_B7d4PD111AAA" });
  const payload = encode({
    sub, azp, v: 2, sid: "sess_local", iss: "https://dima-test.clerk.accounts.dev",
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
    await expect(page.locator("body")).not.toContainText(/[a-zA-Z]/);
    await page.screenshot({ path: ".qa/home-" + width + ".png", fullPage: true });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: ary.signIn })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading")).toHaveText(ary.signIn);
    await mobile(page);
    await page.getByLabel(ary.email).fill("invalid");
    await page.keyboard.press("Enter");
    await expect(page.locator("form").getByRole("alert")).toHaveText(ary.emailError);
    await page.getByRole("link", { name: ary.signUp }).click();
    await expect(page.getByRole("heading")).toHaveText(ary.signUp);
    await mobile(page);
    await expect(page.locator("body")).not.toContainText(/[a-zA-Z]/);
    await page.goto("/absente");
    await expect(page.getByRole("heading")).toHaveText(ary.notFound);
    await expect(page.locator("body")).not.toContainText(/[a-zA-Z]/);
  });

  test("espace privé et nom mixte à " + width, async ({ page }) => {
    await page.route("https://**", (route) => route.abort());
    await page.setViewportSize({ width, height: 844 });
    await page.setExtraHTTPHeaders(session(a.owner));
    await page.goto("/app");
    await expect(page.getByText(a.name)).toBeVisible();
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
