import { cardProgress } from "../cards/display";
import { ary } from "../../i18n/ary";
import type { Presentation } from "../programs/presentation";

export function contrast(color: string) {
  const [r = 0, g = 0, b = 0] = [1,3,5].map(i => {
    const v = parseInt(color.slice(i,i+2),16)/255;
    return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  });
  return .2126*r + .7152*g + .0722*b > .179 ? "#000000" : "#ffffff";
}

export function appleFields(fields: Presentation, balance: number, blocked = false) {
  const t = ary.card;
  return {
    score: { key: "balance", label: t.balance, value: cardProgress(balance,fields.threshold).filled + "/" + fields.threshold },
    reward: { key: "reward", label: t.reward, value: fields.rewardLabel },
    status: { key: "status", label: t.gifts, value: blocked ? ary.wallet.blocked :
      String(Math.floor(balance / fields.threshold)) },
  };
}
