import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PKPass, PassType } from "passkit-generator";
import sharp from "sharp";
import { ary } from "../../i18n/ary";
import type { Database } from "../../server/database";
import { stampImage } from "../cards/stamp-art";
import { cardProgress } from "../cards/display";
import { profileRows, type PublicProfile } from "../merchants/profile";
import { points } from "../../i18n/format";
import { signedQr } from "../cards/crypto";
import { balance, type Step } from "../demo/model";
import { presentation, type Presentation } from "../programs/presentation";
import type { Apple } from "./config";
import { appleFields, contrast } from "./fields";

export type RecordData = {
  firstName?: string | null; memberId?: string; profile?: PublicProfile;
  serial: string; revision: string; ambiguous?: boolean; changed: string; design: Presentation; logo: string | null;
  expires: string | null; step: Step; blocked: boolean; balance: number;
  cardId: string; merchantId: string; lookupCode: string; qrVersion: number;
};

export async function issue(db: Database, config: Apple, id: string, hash: string, trial = false) {
  const [row] = await db.$queryRaw<{serial:string|null}[]>`SELECT public.apple_issue(
    ${config.scope},${id}::uuid,${hash},${trial}) AS serial`;
  return row?.serial;
}

export async function readPass(db: Database, config: Apple, serial: string) {
  const [row] = await db.$queryRaw<{data: RecordData|null}[]>`SELECT public.apple_read(
    ${config.scope},${serial}::uuid) AS data`;
  return row?.data;
}

function rgb(color: string) {
  return "rgb(" + [1,3,5].map(i => parseInt(color.slice(i,i+2),16)).join(", ") + ")";
}

async function artwork(logo: string | null) {
  const icon = await readFile(join(process.cwd(),"public/brand/icon-192.png"));
  const files: Record<string,Buffer> = {};
  await Promise.all([1,2,3].map(async scale => {
    const suffix = scale === 1 ? ".png" : "@"+scale+"x.png";
    files["icon"+suffix] = await sharp(icon).resize(29*scale).png().toBuffer();
    files["logo"+suffix] = await sharp(logo ? Buffer.from(logo,"base64") : icon).resize(50*scale).png().toBuffer();
  }));
  return files;
}

export async function signPass(config: Apple, data: RecordData, qrKey: string) {
  const fields = presentation(data.design);
  const trial = !!data.expires;
  const org = trial ? "Cliyan · Démo" : fields.merchantName;
  const ink = rgb(contrast(fields.color));
  const files = await artwork(data.logo);
  const display = cardProgress(trial ? balance(fields.threshold,data.step) : data.balance, fields.threshold);
  if (!trial) await Promise.all(([1,2,3] as const).map(async scale => {
    files[scale === 1 ? "strip.png" : "strip@"+scale+"x.png"] = await stampImage(fields.color, fields.threshold, display.filled, scale);
  }));
  const pass = new PKPass(files,config.certificates,{
    organizationName: org, description: trial ? org : fields.title,
    logoText: trial ? org : fields.merchantName, backgroundColor: rgb(fields.color),
    foregroundColor: ink, labelColor: ink, passTypeIdentifier: config.type, teamIdentifier: config.team,
    serialNumber: data.serial,
    ...(!config.offline && { authenticationToken: config.token(data.serial), webServiceURL: config.url }),
    voided: !!data.blocked, sharingProhibited: true,
  });
  const store = new PassType("storeCard");
  const { score, reward, status } = appleFields(fields,trial ? balance(fields.threshold,data.step) : data.balance,data.blocked);
  if (trial) store.primaryFields.push(score);
  else {
    store.headerFields.push({...score,value:display.counter});
    store.backFields.push({key:"next", label:ary.card.reward, value:data.blocked ? ary.wallet.blocked : display.next},
      {key:"rule",label:"كيفاش كتخدم الكارط",value:ary.wallet.rule(points(fields.threshold),fields.rewardLabel)});
    if (data.memberId) store.backFields.push({key:"member",label:"رقم العضوية",value:data.memberId});
    if (data.firstName) store.backFields.push({key:"firstName",label:"السّمية",value:data.firstName});
    for (const row of profileRows(data.profile)) {
      const escaped = row.href?.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
      store.backFields.push({key:row.key,label:row.label,value:row.value,
        ...(escaped && { attributedValue:'<a href="'+escaped+'">'+row.label+'</a>' })});
    }
  }
  store.secondaryFields.push(reward,status);
  store.backFields.push({ key: "title", value: trial ? org : fields.title }, { ...reward,key:"fullReward" });
  if (data.expires) {
    pass.setExpirationDate(new Date(data.expires));
    store.auxiliaryFields.push({key:"trial",label:ary.wallet.trial,value:fields.merchantName});
  } else if (!data.blocked) {
    pass.setBarcodes({format:"PKBarcodeFormatQR",message:signedQr(data,qrKey),
      messageEncoding:"iso-8859-1",altText:data.lookupCode});
  }
  pass.types.push(store);
  return pass.getAsBuffer();
}

export async function download(config: Apple, data: RecordData, qrKey: string, request?: Request) {
  const modified = new Date(data.changed).toUTCString();
  const tag = '"' + data.revision + '"';
  const headers = { "Cache-Control":"private, no-store", "Last-Modified":modified, ETag:tag };
  // Sur collision à la seconde HTTP, seule la révision confirme l'égalité.
  const previous = request?.headers.get("if-none-match");
  if (previous ? previous === tag : !data.ambiguous && request?.headers.get("if-modified-since") === modified)
    return new Response(null,{status:304,headers});
  return new Response(new Uint8Array(await signPass(config,data,qrKey)),{headers:{ ...headers,
    "Content-Type":"application/vnd.apple.pkpass","Content-Disposition":'attachment; filename="card.pkpass"' }});
}
