import "server-only";
import { after } from "next/server";
import { appleConfig } from "../modules/apple/config";
import { pushPage } from "../modules/apple/push";
import { db } from "./db";
import { AccessError, statuses } from "../modules/merchants/errors";
import { ary } from "../i18n/ary";

export function notifyApple(id: string) {
  if (process.env.APPLE_WALLET_ENABLED !== "true" && process.env.APPLE_WALLET_MAINTENANCE !== "true") return;
  after(async () => {
    try {
      const config = appleConfig(process.env,"service");
      if (config) console.info({ task:"apple-sync", ...await pushPage(db(),config,id) });
    } catch { console.error({ code:"APPLE_SYNC_FAILED" }); }
  });
}

export async function appleResponse(action: () => Promise<Response>, back?: string) {
  try { return await action(); }
  catch (error) {
    const code = error instanceof AccessError ? error.code : "WALLET_UNAVAILABLE";
    const html = back ? `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p>${ary.wallet.failed}</p><a href="${back}">${ary.card.label}</a></html>` : null;
    return new Response(html,{status:statuses[code],headers:{"Cache-Control":"private, no-store","Content-Type":"text/html; charset=utf-8"}});
  }
}
