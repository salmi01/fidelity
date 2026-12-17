import { randomBytes } from "node:crypto";
import { clerkSetup, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import { demo, localDatabase } from "../../prisma/demo";
import { ary } from "../../src/i18n/ary";
import { openDatabase } from "../../src/server/database";

test("inscription, déconnexion et reconnexion Clerk de développement", async ({ page }) => {
  test.setTimeout(120000);
  await clerkSetup({ publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY });
  await setupClerkTestingToken({ page });
  const email = "dima-" + randomBytes(8).toString("hex") + "+clerk_test@example.com";
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/sign-up", "/sign-in"]) {
    await page.goto(path);
    await page.waitForFunction(() => window.Clerk?.loaded);
    await page.getByLabel(ary.email).fill(email);
    await page.getByRole("button", { name: ary.send }).click();
    await page.getByLabel(ary.code).fill("424242", { timeout: 15000 });
    await page.getByRole("button", { name: ary.verify }).click();
    if (path === "/sign-up") {
      await page.waitForFunction(() => location.pathname === "/app" || !!document.querySelector("#password"));
      if (await page.locator("#password").isVisible()) {
        await page.locator("#password").fill(randomBytes(24).toString("hex") + "Aa!");
        await page.getByRole("button", { name: ary.signUp }).click();
      }
    }
    await expect(page.getByRole("heading", { name: ary.merchants })).toBeVisible({ timeout: 15000 });
    await page.waitForFunction(() => !!window.Clerk?.user?.id);
    if (path === "/sign-up") {
      await expect(page.getByText(ary.pilotInfo)).toBeVisible();
      const clerkUserId = await page.evaluate(() => window.Clerk.user!.id);
      const operator = openDatabase(localDatabase(process.env.TEST_OPERATOR_URL, true));
      try {
        await operator.pilotAccess.create({ data: { clerkUserId, enabled: true } });
      } finally {
        await operator.$disconnect();
      }
      await page.getByRole("button", { name: ary.signOut }).click();
      await expect(page).toHaveURL("/");
    }
  }
  await page.getByLabel(ary.merchantName).fill("محل ديما");
  await page.getByRole("button", { name: ary.create }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("محل ديما", { timeout: 15000 });
  await expect(page.getByLabel(ary.program.reward)).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  for (const [resource, status] of [[id, 200], [demo[0].id, 404]] as const) {
    const response = await page.request.get("/api/merchants/" + resource);
    expect(response.status()).toBe(status);
  }
});
