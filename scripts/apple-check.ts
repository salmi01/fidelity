import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { appleConfig } from "../src/modules/apple/config";
import { signPass } from "../src/modules/apple/pass";
import { example } from "../src/modules/demo/model";
import { inspectPass } from "../tests/test-apple";

const origin = "https://cliyan.com";
let stage = "configuration locale";
function check(ok: unknown): asserts ok {
  if (!ok) throw new Error();
}

async function main() {
  const args = process.argv.slice(2);
  check(!args.length || (args.length === 1 && args[0] === "--live"));
  const env = parse(readFileSync(".env"));
  const config = appleConfig({ ...env, APP_ORIGIN: origin, NODE_ENV: "production" }, "demo");
  check(config && !config.local && env.APPLE_WWDR_DER);
  check(Object.entries(env).every(([k,v]) => !k.startsWith("APPLE_") || v.length <= 5000));
  const design = example("cafe");
  const inspect = (bytes: Buffer, score: number) => {
    const pass = inspectPass(bytes,env.APPLE_WWDR_DER!,config.certificates.signerCert);
    check(pass.webServiceURL === origin + "/api/apple" && pass.passTypeIdentifier === config.type);
    check(pass.teamIdentifier === config.team && pass.organizationName === "Cliyan · Démo");
    check(!pass.barcode && !pass.barcodes && pass.storeCard.primaryFields[0].value === score + "/9");
    check(/^[a-f0-9-]{36}$/.test(pass.serialNumber) && /^[\w-]{43}$/.test(pass.authenticationToken));
    const ttl = Date.parse(pass.expirationDate) - Date.now();
    check(ttl > 0 && ttl <= 86520000);
    return pass;
  };
  stage = "signature locale et vérification OpenSSL";
  inspect(await signPass(config,{
    serial:randomUUID(), revision:"1", changed:new Date().toISOString(), logo:null,
    design:{ ...design, title:"Cliyan", icon:null, logoId:null }, expires:new Date(Date.now()+86400000).toISOString(),
    step:0, blocked:false, balance:7, cardId:"", merchantId:"", lookupCode:"", qrVersion:0,
  },""),7);
  console.log("Signature locale, certificat, manifeste, PNG et URL HTTPS validés.");
  if (!args.length) return;

  // Aucune clé locale, session client ou connexion PostgreSQL dans les requêtes.
  let cookie = "";
  async function request(path:string, init:RequestInit = {}, status=200) {
    const res = await fetch(origin + path,{...init,redirect:"error",signal:AbortSignal.timeout(20000)});
    check(res.status === status);
    return res;
  }
  async function command(body:object) {
    const result = await request("/api/demo?wallet=apple",{method:"POST",
      headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify(body)});
    if (!cookie) {
      const header=result.headers.getSetCookie().find(v=>v.startsWith("cliyan_apple="));
      check(header && /; Secure/i.test(header) && /; HttpOnly/i.test(header));
      cookie=header.split(";")[0]!;
    }
    return result.json();
  }
  async function read(res:Response,score:number) {
    check(res.headers.get("content-type")==="application/vnd.apple.pkpass");
    check(res.headers.get("cache-control")?.includes("no-store"));
    return inspect(Buffer.from(await res.arrayBuffer()),score);
  }
  stage="disponibilité de la démo sur cliyan.com";
  check((await (await request("/api/demo/apple")).json()).available===true);
  stage="réservation de la démo";
  let {state}=await command({action:"prepare",design,step:0});
  const action=(name:string)=>command({action:name,generation:state.generation,version:state.version,key:randomUUID()});
  let path="";
  let auth="";
  try {
    stage="téléchargement et signature Netlify";
    const first=await read(await request("/api/demo/apple?generation="+encodeURIComponent(state.generation),
      {method:"POST",headers:{Origin:origin,Cookie:cookie}}),7);
    path="/api/apple/v1/passes/"+config.type+"/"+first.serialNumber;
    auth="ApplePass "+first.authenticationToken;
    stage="refus sans authentification";
    await request(path,{},401);
    for(const [name,score] of [["visit",8],["visit",9],["give",0],["restart",7]] as const) {
      stage="solde "+score+"/9";
      const next=await action(name);
      check(next.state && !next.stale);
      state=next.state;
      const pass=await read(await request(path,{headers:{Authorization:auth}}),score);
      check(pass.serialNumber===first.serialNumber && pass.expirationDate===first.expirationDate &&
        pass.authenticationToken===first.authenticationToken);
    }
  } finally {
    check((await action("end")).ended);
  }
  stage="invalidation après clôture";
  await request(path,{headers:{Authorization:auth}},404);
  console.log("Cliyan.com validé, démo 7 → 8 → 9 → 0 → 7 clôturée. APNs et installation iOS non testés.");
}

main().catch(()=>{
  console.error("Échec du contrôle Apple pendant l’étape suivante — "+stage);
  process.exitCode=1;
});
