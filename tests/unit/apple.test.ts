import { randomUUID,randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { it,expect,vi } from "vitest";
import { inspectPass,testApple } from "../test-apple";
import { appleConfig,authorized,seal,unseal } from "../../src/modules/apple/config";
import { download,signPass, type RecordData } from "../../src/modules/apple/pass";
import { classify,pushPage } from "../../src/modules/apple/push";
import { signedQr } from "../../src/modules/cards/crypto";
import { demoLimits } from "../../src/modules/demo/config";

const http = vi.hoisted(() => ({connect:vi.fn()}));
vi.mock("node:http2",()=>http);
const env=testApple();
const config=appleConfig(env)!;
const key=randomBytes(32).toString("hex");
const card:RecordData={serial:randomUUID(),revision:"1",changed:new Date().toISOString(),logo:null,
  design:{merchantName:"Café قهوة",title:"مكافأة",color:"#ffffff",threshold:9,rewardLabel:"Café مجاني",icon:null,logoId:null},
  expires:null,step:0,blocked:false,balance:0,cardId:randomUUID(),merchantId:randomUUID(),qrVersion:1,lookupCode:"ABCDEFGHIJKLMNOP"};

it("omet les identifiants du service sur une copie locale hors ligne",async()=>{
  const pass=inspectPass(await signPass({...config,offline:true},card,key),env.APPLE_WWDR_DER);
  expect("webServiceURL" in pass || "authenticationToken" in pass).toBe(false);
  expect(pass.barcodes[0].message===signedQr(card,key)).toBe(true);
  const dev={...env,ISOLATED_BUILD:"0",NODE_ENV:"development",DATABASE_URL:"postgresql://test@127.0.0.1:55438/dima_local"};
  expect(!!appleConfig(dev)).toBe(false); // Autorité fictive interdite hors suite isolée.
  expect(!!appleConfig(dev,"service")).toBe(false);
});

it("sépare les interrupteurs, le service et les certificats",()=>{
  for(const apple of ["true","false"]) for(const google of ["true","false"]) {
    const settings={...env,APPLE_WALLET_ENABLED:apple,GOOGLE_WALLET_ENABLED:google,GOOGLE_WALLET_DEMO_ENABLED:"true"};
    expect(!!appleConfig(settings)).toBe(apple==="true");
    expect(!!demoLimits(settings,true)).toBe(apple==="true");
    expect(!!demoLimits(settings)).toBe(google==="true");
  }
  expect(!!appleConfig({...env,APPLE_WALLET_ENABLED:"false",APPLE_WALLET_MAINTENANCE:"true"},"service")).toBe(true);
  expect(!!appleConfig({...env,APPLE_WALLET_DEMO_ENABLED:"false"},"demo")).toBe(false);
  for(const override of [{APPLE_CERT_DER:""},{APPLE_KEY_PASSWORD:"wrong"},{APPLE_TEAM_ID:"WRONGTEAM1"},
    {APPLE_PASS_TYPE_ID:"pass.other"},{APPLE_WWDR_DER:env.APPLE_CERT_DER},{APP_ORIGIN:"https://example.org"}])
    expect(!!appleConfig({...env,...override})).toBe(false);
  expect(!!appleConfig(env,"issue",Date.now()+172800000)).toBe(false);
  expect(authorized(config,card.serial,"ApplePass "+config.token(randomUUID()))).toBe(false);
  const token=randomBytes(32).toString("hex");
  expect(unseal(config,seal(config,token))===token).toBe(true);
  expect([classify(200),classify(410),classify(400,"BadDeviceToken"),classify(429),classify(503),classify(403)])
    .toEqual(["ok","invalid","invalid","retry","retry","failed"]);
});

it("envoie la notification Wallet HTTP/2 sans données métier au transport simulé",async()=>{
  const stream=Object.assign(new EventEmitter(),{end:vi.fn(()=>{
    stream.emit("response",{":status":200});
    stream.emit("end");
  })});
  const request=vi.fn<(headers:Record<string,string>)=>typeof stream>(()=>stream);
  const destroy=vi.fn();
  http.connect.mockReturnValue(Object.assign(new EventEmitter(),{request,destroy}));
  const token=randomBytes(32).toString("hex");
  const database={$queryRaw:async()=>[{lease:randomUUID(),push:seal(config,token)}],$executeRaw:vi.fn()};
  const result=await pushPage(database as unknown as Parameters<typeof pushPage>[0],{...config,local:false});
  expect(result).toEqual({count:1,errors:0});
  const [origin,options]=http.connect.mock.calls[0]!;
  expect(origin).toBe("https://api.push.apple.com");
  expect(options.key===config.certificates.signerKey && options.cert.includes(config.certificates.signerCert)).toBe(true);
  const headers=request.mock.calls[0]![0];
  expect(headers[":method"]).toBe("POST");
  expect(headers[":path"]==="/3/device/"+token).toBe(true);
  expect(headers["apns-topic"]).toBe(config.type);
  expect(stream.end).toHaveBeenCalledWith("{}");
  expect(destroy).toHaveBeenCalledOnce();
});

it("évite un 304 erroné dans la même seconde",async()=>{
  const request=new Request(config.url,{headers:{"If-Modified-Since":new Date(card.changed).toUTCString()}});
  expect((await download(config,card,key,request)).status).toBe(304);
  expect((await download(config,{...card,ambiguous:true,revision:"2"},key,request)).status).toBe(200);
});

it("vérifie CMS détaché, manifeste, images, solde absolu, QR et retrait",async()=>{
  for(const balance of [0,9,13]) {
    const pass=inspectPass(await signPass(config,{...card,balance,firstName:"نور",memberId:"public-member",profile:{hours:"8–18",whatsapp:"+212600000001"}},key),env.APPLE_WWDR_DER);
    expect(pass.storeCard.headerFields[0].value).toBe((balance === 13 ? 4 : balance)+" / 9");
    expect(pass.storeCard.secondaryFields[1].value).toBe(balance>=9?"1":"0");
    expect(pass.storeCard.backFields).toEqual(expect.arrayContaining([
      expect.objectContaining({key:"member",value:"public-member"}), expect.objectContaining({key:"firstName",value:"نور"}),
      expect.objectContaining({key:"whatsapp",attributedValue:expect.stringContaining("https://wa.me/212600000001")})
    ]));
    expect(pass.logoText).toBe(card.design.merchantName);
    expect(pass.barcodes[0].message===signedQr(card,key)).toBe(true);
    expect(pass.barcodes[0].altText===card.lookupCode).toBe(true);
    expect(pass.authenticationToken===config.token(card.serial)).toBe(true);
    expect(pass.webServiceURL).toBe(config.url);
    expect(/recover|Clerk/.test(JSON.stringify(pass))).toBe(false);
  }
  const blocked=inspectPass(await signPass(config,{...card,blocked:true},key),env.APPLE_WWDR_DER);
  expect(blocked.voided).toBe(true);
  expect(blocked.barcodes).toBeUndefined();
},15000);
