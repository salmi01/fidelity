import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ary } from "../../src/i18n/ary";
import { site } from "../../src/i18n/site";
import { demo } from "../../prisma/demo";
import { inspectPass } from "../test-apple";

test("carte Apple, remise par formulaire et protocole PassKit",async({page,request})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/join/"+demo[0].slug);
  await page.getByRole("button",{name:ary.card.join}).click();
  const button=page.getByRole("button",{name:ary.wallet.apple});
  await expect(button).toBeVisible();
  const path="/api/cards/"+new URL(page.url()).pathname.split("/").at(-1)+"/wallet/apple";
  const headers={Origin:process.env.APP_ORIGIN!};
  expect((await request.post(path,{headers})).status()).toBe(401);
  expect((await page.request.post(path,{headers:{Origin:"https://example.invalid"}})).status()).toBe(403);
  await page.screenshot({path:".qa/brand/apple-card-390.png",fullPage:true});
  const file=page.waitForEvent("download",{timeout:10000});
  const submission=page.waitForRequest(r=>r.url().endsWith(path));
  await button.click();
  const downloaded=await file;
  expect((await submission).headers().origin).toBe(headers.Origin);
  expect(downloaded.suggestedFilename()).toBe("card.pkpass");
  const pass=inspectPass(readFileSync(await downloaded.path()),process.env.APPLE_WWDR_DER!);
  const again=await page.request.post(path,{headers});
  expect(again.headers()["content-type"]).toBe("application/vnd.apple.pkpass");
  expect(again.headers()["cache-control"]).toContain("no-store");
  const second=inspectPass(await again.body(),process.env.APPLE_WWDR_DER!);
  expect(second.serialNumber===pass.serialNumber && second.authenticationToken===pass.authenticationToken).toBe(true);
  const auth={Authorization:"ApplePass "+pass.authenticationToken};
  const root="/api/apple/v1/";
  const pair=pass.passTypeIdentifier+"/"+pass.serialNumber;
  const get=root+"passes/"+pair;
  const registration=root+"devices/test_device/registrations/"+pair;
  const list=root+"devices/test_device/registrations/"+pass.passTypeIdentifier;
  expect((await request.get(list)).status()).toBe(204);
  expect((await request.get(get,{headers:{Authorization:"ApplePass wrong"}})).status()).toBe(401);
  const data={pushToken:"ab".repeat(32)};
  expect((await request.post(registration,{data})).status()).toBe(401);
  for(const status of [201,200]) expect((await request.post(registration,{headers:auth,data})).status()).toBe(status);
  const result=await (await request.get(list)).json();
  expect(result.serialNumbers[0]===pass.serialNumber).toBe(true);
  expect((await request.get(list+"?passesUpdatedSince="+result.lastUpdated)).status()).toBe(204);
  const response=await request.get(get,{headers:auth});
  expect(response.status()).toBe(200);
  expect((await request.get(get,{headers:{...auth,"If-Modified-Since":response.headers()["last-modified"]!,
    "If-None-Match":response.headers().etag!}})).status()).toBe(304);
  expect((await request.delete(registration)).status()).toBe(401);
  expect((await request.delete(registration,{headers:auth})).status()).toBe(200);
  expect((await request.get(list)).status()).toBe(204);
  expect((await request.post(root+"log",{data:{logs:["test"]}})).status()).toBe(200);
  expect((await request.post(root+"log",{data:{logs:["a".repeat(9000)]}})).status()).toBe(422);
});

test("démo Apple, retour sans installation, mises à jour, clôture et web",async({page,request})=>{
  await page.setViewportSize({width:1440,height:980});
  await page.goto("/#demo");
  const button=page.getByRole("button",{name:ary.wallet.apple});
  await expect(button).toBeVisible();
  await page.locator("#demo-card").screenshot({path:".qa/brand/apple-demo-1440.png"});
  const file=page.waitForEvent("download");
  await button.click();
  const pass=inspectPass(readFileSync(await (await file).path()),process.env.APPLE_WWDR_DER!);
  expect(pass.organizationName).toBe("Cliyan · Démo");
  expect(pass.barcodes).toBeUndefined();
  expect(Date.parse(pass.expirationDate)-Date.now()).toBeGreaterThan(86360000);
  await page.reload();
  await expect(page.getByText(site.demo.linked)).toBeVisible();
  const path="/api/apple/v1/passes/"+pass.passTypeIdentifier+"/"+pass.serialNumber;
  const headers={Authorization:"ApplePass "+pass.authenticationToken};
  for(const score of [7,8,9,0,7]) {
    if(score!==7 || (await page.getByRole("progressbar").getAttribute("aria-valuenow"))==="0")
      await page.locator(".simulate").click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow",String(score));
    const latest=await request.get(path,{headers});
    expect(latest.status()).toBe(200);
    const updated=inspectPass(await latest.body(),process.env.APPLE_WWDR_DER!);
    expect(updated.storeCard.primaryFields[0].value).toBe(score+"/9");
    expect(updated.expirationDate).toBe(pass.expirationDate);
  }
  page.once("dialog",d=>d.accept());
  await page.getByText(site.demo.end).click();
  await expect(page.getByLabel(site.demo.shop)).toBeVisible();
  expect((await request.get(path,{headers})).status()).toBe(404);
  await page.locator(".simulate").click();
  await expect(page.getByText(site.demo.one)).toBeVisible();
});
