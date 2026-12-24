import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { example } from "../src/modules/demo/model";
import { GoogleWallet } from "../src/modules/wallet/google";

// Génération hors ligne. Aucun secret du projet, aucune écriture sur l’émetteur.
const issuer = "3388000000023269786";
const source = "docs/google-wallet/";
const output = ".qa/google-wallet/";
const draft = JSON.parse(await readFile(source+"LoyaltyClass.json","utf8"));
assert.equal(draft.id, issuer+".cliyan_demo_v1");
assert.equal(draft.reviewStatus,"DRAFT");
assert.equal(draft.programLogo.sourceUri.uri,"https://cliyan.com/brand/google-wallet.png");
const logo = await sharp("public/brand/google-wallet.png").metadata();
assert.ok(logo.width === logo.height && logo.width >= 660 && logo.format === "png");
const generation = randomUUID();
const expires = new Date(Date.now()+86400000).toISOString();
const object = JSON.parse((await readFile(source+"LoyaltyObject.template.json","utf8"))
  .replace("{{generation}}",generation).replace("{{expires}}",expires));

// Comparer le modèle au véritable corps HTTP produit par le serveur.
let payload: unknown;
const wallet = new GoogleWallet({
  issuer, origin:"cliyan.com", logo:draft.programLogo.sourceUri.uri,
  email:"offline@example.invalid", key:generateKeyPairSync("rsa",{modulusLength:2048}).privateKey,
}, async (url,init) => {
  const path = new URL(String(url)).pathname;
  if (path === "/token") return Response.json({access_token:"simulation"});
  if (path.endsWith("/loyaltyClass/"+draft.id)) return Response.json({...draft,reviewStatus:"APPROVED"});
  assert.ok(path.endsWith("/loyaltyObject") && init?.method === "POST");
  payload = JSON.parse(String(init.body));
  return Response.json({});
});
await wallet.syncDemo({generation,expires,design:example("cafe"),step:0,pending:true,version:0},
  false,AbortSignal.timeout(5000));
assert.deepEqual(payload,object);
await mkdir(output,{recursive:true});
for (const [file,data] of [["LoyaltyClass",draft],["LoyaltyObject",object]] as const) {
  await writeFile(output+file+".json",JSON.stringify(data,null,2)+"\n");
}
console.log("Fichiers vérifiés hors ligne dans "+output+" — classe DRAFT, exemple valable jusqu’au "+expires);
