import "server-only";
import { notifyApple } from "./apple";
import { after } from "next/server";
import { GoogleWallet, googleConfig } from "../modules/wallet/google";
import { synchronizeTarget, type WalletTarget } from "../modules/wallet/service";
import { db } from "./db";
import { runtimeSettings } from "./env";

// La transaction métier a déjà inscrit la tâche durable avant cet appel.
export function notifyWallet(target: WalletTarget) {
  notifyApple("cardId" in target ? target.cardId : target.programId);
  if (process.env.GOOGLE_WALLET_ENABLED !== "true") return;
  after(async () => {
    const task = "cardId" in target ? "wallet-card" : "wallet-design";
    try {
      const config = googleConfig(process.env);
      if (!config) return;
      const result = await synchronizeTarget(db(), new GoogleWallet(config), runtimeSettings().CARD_QR_SIGNING_KEY, target);
      console.info({ task, ...result });
    } catch {
      console.error({ task, code: "WALLET_IMMEDIATE_FAILED" });
    }
  });
}
