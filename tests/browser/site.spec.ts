import { expect, test, type Page } from "@playwright/test";
import { ary } from "../../src/i18n/ary";
import { site } from "../../src/i18n/site";
import { contact } from "../../src/i18n/information";

const routes = ["/", "/privacy", "/terms", "/contact"];
const origin = "https://cliyan.com";

test("modèles, options, bornes et contraste du simulateur à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#demo");
  await page.getByRole("button", { name: ary.program.sectors.bakery }).click();
  await expect(page.locator(".pass-gift")).toHaveText(ary.program.suggestions.bakery);
  await page.getByRole("button", { name: ary.program.edit }).click();
  const threshold = page.getByLabel(ary.program.threshold);
  const meter = page.getByRole("progressbar");
  const button = page.locator(".simulate");
  await page.getByLabel(/HEX/).fill("#FFFFFF");
  await expect(page.locator(".pass")).toHaveCSS("color", "rgb(0, 0, 0)");
  await page.getByLabel(ary.program.reward).fill("هدية Atlas");
  for (const value of ["1","2.5","101"]) {
    await threshold.fill(value);
    await expect(button).toBeDisabled();
  }
  for (const n of [2,100]) {
    await threshold.fill(String(n));
    await button.focus();
    for (const count of [n-2,n-1,n,0]) {
      await expect(meter).toHaveAttribute("aria-valuenow", String(count));
      await page.keyboard.press("Enter");
    }
    await expect(meter).toHaveAttribute("aria-valuenow", String(n-2));
    await checkWidth(page);
  }
  page.once("dialog", dialog => dialog.dismiss());
  await page.locator(".sectors button").first().click();
  await expect(threshold).toHaveValue("100");
  await page.locator("#demo").scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".qa/brand/demo-options-360.png" });
  page.once("dialog", dialog => dialog.accept());
  await page.locator(".sectors button").first().click();
  await expect(threshold).toHaveValue("9");
  await page.getByText(site.demo.clear).click();
  await expect(page.getByLabel(site.demo.shop)).toHaveValue("");
  await expect(page.locator("[aria-live=polite]")).toContainText(site.demo.two);
  await button.dblclick();
  await expect(meter).toHaveAttribute("aria-valuenow","8");
});

async function checkWidth(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

for (const width of [320, 360, 390, 768, 1440]) {
  test("site public et démo locale à " + width, async ({ page, context }) => {
    const unexpected: string[] = [];
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.origin !== process.env.APP_ORIGIN || url.pathname.startsWith("/api/") ||
          request.method() !== "GET" || /clerk|wallet|sign-in|sign-up/i.test(url.pathname)) unexpected.push(url.pathname);
    });
    await page.setViewportSize({ width, height: width < 740 ? 844 : 960 });
    for (const path of routes) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page.locator('html[lang="ary"][dir="rtl"]')).toHaveCount(1);
      await expect(page.locator("h1")).toHaveCount(1);
      const title = await page.title();
      const canonical = path === "/" ? origin : origin + path;
      expect(title).toContain(ary.brand);
      expect(title).not.toContain("ديما");
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", origin + "/brand/social.png");
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      for (const region of ["header", "footer"]) {
        await expect(page.locator(region + " .brand img")).toHaveAttribute("src", "/brand/cream.webp");
        await expect(page.locator(region)).not.toContainText("ديما");
      }
      for (const path of routes) await expect(page.locator('footer a[href="' + path + '"]').first()).toBeVisible();
      for (const path of ["/sign-in", "/sign-up"]) await expect(page.locator('header a[href="' + path + '"]')).toBeVisible();
      await checkWidth(page);
      if (path === "/") {
        await expect(page.locator(".device button")).toBeEnabled();
        await page.screenshot({ path: ".qa/brand/demo-" + width + ".png" });
        const tree = await page.locator(".device").ariaSnapshot();
        expect(tree).toContain('progressbar "' + ary.card.balance + '"');
        expect(tree).toContain('button "' + site.demo.add + '"');
        expect(tree).toContain(site.demo.label);
        await expect(page.locator(".device .wordmark")).toHaveAttribute("src", "/brand/green.webp");
        await expect(page.locator(".pitch h1")).toHaveCSS("font-family", /Noto Sans Arabic/);
        const paragraph = page.locator(".pitch p");
        await expect(paragraph).toHaveCSS("font-family", /^"?Tajawal/);
        await expect(paragraph).toHaveCSS("font-weight", "400");
        expect(await paragraph.evaluate(el => Array.from(document.fonts).some(font =>
          font.family.includes("Tajawal") && font.weight === "400" && font.status === "loaded") &&
          document.fonts.check("400 18px Tajawal", el.textContent))).toBe(true);
        if (width === 1440) {
          expect(await paragraph.evaluate(el => Math.round(el.getBoundingClientRect().height /
            parseFloat(getComputedStyle(el).lineHeight)))).toBe(3);
        }
      }
      expect(await page.locator("img.wordmark").evaluateAll(images =>
        images.every(image => image instanceof HTMLImageElement && image.naturalWidth === 788 && image.naturalHeight === 307)
      )).toBe(true);
      const capture = (label: string) => page.screenshot({ path: ".qa/brand/" + label + "-" + width + ".png", fullPage: true });
      await capture(path.slice(1) || "home");
      if (path === "/privacy" || path === "/terms") {
        const main = page.getByRole("main");
        await expect(main).toContainText("Cliyan");
        await expect(main).toContainText("فالمغرب");
        await expect(main).not.toContainText("هاد النص مزال مشروع");
        const email = main.getByRole("link", { name: site.email });
        await expect(email).toHaveAttribute("href", "mailto:support@cliyan.com");
        await expect(email.locator("bdi")).toHaveAttribute("dir", "ltr");
      }
      if (path === "/contact") {
        await expect(page.locator("a.address")).toHaveAttribute("href","mailto:support@cliyan.com");
        await expect(page.locator("main")).not.toContainText("البريد ديال الدعم مزال فالتجربة");
        await expect(page.getByText(site.email)).toHaveAttribute("dir", "ltr");
        for (const [label, subject] of contact.subjects) {
          await expect(page.locator(".subjects").getByText(label,{exact:true})).toHaveAttribute("href",
            "mailto:" + site.email + "?subject=" + encodeURIComponent(subject));
        }
      }
      if (path !== "/") continue;
      await expect(page.locator(".closing")).toContainText(site.pilot);
      await expect(page.getByRole("link", { name: site.activate })).toHaveAttribute("href", "/contact");
      await page.getByText(site.try).click();
      const input = page.getByLabel(site.demo.shop);
      await expect(page.locator("#demo")).toBeFocused();
      await expect(input).not.toBeFocused();
      await expect(input).toBeInViewport();
      await expect(page.locator(".device a[href='/sign-up']")).toHaveText(site.demo.signup);
      await expect(page.locator(".sectors button")).toHaveCount(10);
      const calls: string[] = [];
      page.on("request", req => {
        // Chrome peut terminer le chargement de l’icône après l’hydratation.
        if (req.method() === "GET" && req.url() === process.env.APP_ORIGIN + "/brand/favicon.svg") return;
        calls.push(new URL(req.url()).pathname);
      });
      const name = "قهوة الأطلس Atlas 42 مراكش المدينة";
      await input.fill("مقهى النخيل");
      const shop = page.locator(".pass-heading bdi").first();
      await expect(shop).toHaveText("مقهى النخيل");
      await input.fill(name);
      await expect(shop).toHaveText(name);
      await checkWidth(page);
      const meter = page.getByRole("progressbar");
      await expect(meter).toHaveAttribute("aria-valuenow", "7");
      for (let i = 0; i < 16 && !await page.locator(".simulate:focus").count(); i++) await page.keyboard.press("Tab");
      const button = page.locator(".device button");
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS("outline-style", "solid");
      for (const count of [8, 9]) {
        await page.keyboard.press("Enter");
        if (count === 8) await expect(page.getByText(site.demo.one)).toBeVisible();
        await expect(meter).toHaveAttribute("aria-valuenow", String(count));
        await expect(button).toBeFocused();
      }
      await expect(page.getByText(site.demo.win)).toBeVisible();
      await expect(page.getByText(site.demo.label)).toBeVisible();
      await checkWidth(page);
      await expect(meter.locator('[data-filled="true"]')).toHaveCount(9);
      await capture("reward");
      await page.locator(".device").screenshot({ path: ".qa/brand/demo-reward-" + width + ".png" });
      await page.keyboard.press("Enter");
      await expect(meter).toHaveAttribute("aria-valuenow", "0");
      await expect(button).toHaveText(site.demo.reset);
      await page.keyboard.press("Enter");
      await expect(meter).toHaveAttribute("aria-valuenow", "7");
      await input.fill("  ");
      await expect(shop).toHaveText(site.demo.example);
      expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
      expect(calls).toEqual([]);
      await page.locator(".hero-actions a[href='#how']").click();
      await expect(page.locator("#how")).toBeInViewport();
      await page.locator("summary").first().click();
      await expect(page.locator("details p").first()).toBeVisible();
    }
    if (width === 1440) {
      await page.locator("header nav a[href='/#faq']").click();
      await expect(page.locator("#faq")).toBeInViewport();
    }
    expect(unexpected).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
}

test("rendu sans JavaScript et exclusion des prévisualisations", async ({ browser, request }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 740 } });
  for (const path of routes) {
    await page.goto(new URL(path, process.env.APP_ORIGIN).href);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('header a[href="/sign-in"]')).toBeVisible();
    if (path === "/") {
      await expect(page.getByText(site.demo.offline)).toBeVisible();
      await expect(page.locator(".device button")).toBeDisabled();
      await page.locator("summary").last().click();
      await expect(page.locator("details p").last()).toBeVisible();
    }
    await checkWidth(page);
    await page.locator('footer a[href="/contact"]').click();
    await expect(page.locator("h1")).toHaveText(site.contact);
  }
  await page.close();
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<loc>");
});
