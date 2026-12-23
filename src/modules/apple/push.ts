import { connect } from "node:http2";
import type { Database } from "../../server/database";
import { unseal, type Apple } from "./config";

type Outcome = "ok" | "invalid" | "retry" | "failed";
export function classify(status: number, reason?: string): Outcome {
  if (status === 200) return "ok";
  if (status === 410 || reason === "BadDeviceToken") return "invalid";
  return status === 429 || status >= 500 ? "retry" : "failed";
}

async function send(config: Apple, token: string): Promise<Outcome> {
  if (config.local || !/^[a-f0-9]{32,256}$/i.test(token)) return "failed";
  const { signerCert, signerKey, wwdr } = config.certificates;
  const client = connect("https://api.push.apple.com",{cert:signerCert+"\n"+wwdr,key:signerKey});
  try {
    return await new Promise<Outcome>(resolve => {
      const timer = setTimeout(() => finish("retry"),4500);
      function finish(outcome: Outcome) { clearTimeout(timer); resolve(outcome); }
      client.on("error",() => finish("retry"));
      const stream = client.request({":method":"POST",":path":"/3/device/"+token,
        "apns-topic":config.type,"apns-push-type":"background","apns-priority":"5",
        "content-type":"application/json"});
      let status = 500;
      let body = "";
      stream.on("response",h => { status = Number(h[":status"]); });
      stream.on("data",chunk => { if (body.length < 2048) body += chunk; });
      stream.on("error",() => finish("retry"));
      stream.on("end",() => {
        try { finish(classify(status,body ? JSON.parse(body).reason : undefined)); }
        catch { finish("retry"); }
      });
      stream.end("{}");
    });
  } finally { client.destroy(); }
}

export async function pushPage(db: Database, config: Apple, focus: string|null = null, deliver = send) {
  const jobs = await db.$queryRaw<{lease:string;push:string}[]>`
    SELECT * FROM public.apple_claim(${config.scope},${focus}::uuid)`;
  const outcomes = await Promise.all(jobs.map(async job => {
    let outcome: Outcome;
    try { outcome = await deliver(config,unseal(config,job.push)); }
    catch { outcome = "retry"; }
    await db.$executeRaw`SELECT public.apple_finish(${job.lease}::uuid,${outcome})`;
    return outcome;
  }));
  return { count:jobs.length, errors:outcomes.filter(v => v==="failed" || v==="retry").length };
}
