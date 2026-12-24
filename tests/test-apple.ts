import { execFileSync } from "node:child_process";
import { randomBytes,createHash,X509Certificate } from "node:crypto";
import { existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";

const git = "C:/Program Files/Git/usr/bin/openssl.exe";
function temporary<T>(fn:(path:string,run:(...args:string[])=>Buffer)=>T) {
  const cwd = mkdtempSync(join(tmpdir(),"cliyan-cert-"));
  try {
    return fn(cwd,(...args) => execFileSync(existsSync(git) ? git : "openssl",args,
      {cwd,stdio:"pipe",windowsHide:true}));
  } finally { rmSync(cwd,{recursive:true,force:true}); }
}

export function testApple() {
  return temporary((dir,run) => {
    writeFileSync(join(dir,"openssl.cnf"),"[req]\ndistinguished_name=dn\n[dn]\n[ca_ext]\nbasicConstraints=critical,CA:TRUE\n[leaf]\nbasicConstraints=CA:FALSE\n");
    const common = ["-config","openssl.cnf","-newkey","rsa:2048","-nodes"];
    run("req",...common,"-x509","-days","2","-extensions","ca_ext","-subj","/CN=Local WWDR","-keyout","ca.key","-out","ca.pem");
    run("req",...common,"-new","-subj","/CN=Local/UID=pass.test.cliyan/OU=TESTTEAM01","-keyout","pass.key","-out","pass.csr");
    run("x509","-req","-in","pass.csr","-CA","ca.pem","-CAkey","ca.key","-set_serial","2","-days","1",
      "-extfile","openssl.cnf","-extensions","leaf","-out","pass.pem");
    return {
      APPLE_WALLET_ENABLED:"true", APPLE_WALLET_DEMO_ENABLED:"true", APPLE_TEAM_ID:"TESTTEAM01",
      APPLE_PASS_TYPE_ID:"pass.test.cliyan",APPLE_TOKEN_KEY:randomBytes(32).toString("hex"),
      APPLE_CERT_DER:run("x509","-in","pass.pem","-outform","DER").toString("base64"),
      APPLE_WWDR_DER:run("x509","-in","ca.pem","-outform","DER").toString("base64"),
      APPLE_KEY_DER:run("pkcs8","-topk8","-in","pass.key","-passout","pass:temporary","-outform","DER").toString("base64"),
      APPLE_KEY_PASSWORD:"temporary", ISOLATED_BUILD:"1",APP_ORIGIN:"http://localhost:3111",
    };
  });
}

export function inspectPass(bytes:Buffer,ca:string,expectedSigner?:string) {
  const files = unzipSync(bytes);
  const manifest = JSON.parse(Buffer.from(files["manifest.json"]!).toString());
  for (const file of Object.keys(files).filter(k => !["manifest.json","signature"].includes(k))) {
    assert.equal(createHash("sha1").update(files[file]!).digest("hex"),manifest[file]);
  }
  for (const [name,size] of [["logo",50],["icon",29]] as const) {
    for (const scale of [1,2,3]) {
      const file = files[name+(scale===1?"":"@"+scale+"x")+".png"]!;
      assert.equal(Buffer.from(file).readUInt32BE(16),scale*size);
    }
  }
  temporary((dir,run) => {
    writeFileSync(join(dir,"ca.der"),Buffer.from(ca,"base64"));
    run("x509","-inform","DER","-in","ca.der","-out","ca.pem");
    writeFileSync(join(dir,"manifest"),files["manifest.json"]!);
    writeFileSync(join(dir,"signature"),files.signature!);
    run("cms","-verify","-binary","-inform","DER","-in","signature","-content","manifest",
      "-CAfile","ca.pem","-partial_chain","-purpose","any","-signer","signer.pem","-out","verified");
    if (expectedSigner) assert.ok(new X509Certificate(readFileSync(join(dir,"signer.pem"))).raw
      .equals(new X509Certificate(expectedSigner).raw));
    assert.ok(readFileSync(join(dir,"verified")).equals(files["manifest.json"]!));
  });
  return JSON.parse(Buffer.from(files["pass.json"]!).toString());
}
