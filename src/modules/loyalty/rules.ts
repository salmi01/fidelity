import { AccessError } from "../merchants/errors";
import type { Intent } from "./input";

type State = { balance: number; version: number; threshold: number; recent: boolean };
type Original = { kind: string; delta: number; corrections: unknown[] };

export function calculate(card: State, input: Intent, original?: Original) {
  if (card.version !== input.expectedVersion) throw new AccessError("STALE_CARD");
  let delta: number;
  switch (input.kind) {
    case "EARN":
      if (card.recent && !input.confirmRecent) throw new AccessError("RECENT_EARN");
      delta = 1;
      break;
    case "REDEEM":
      delta = -card.threshold;
      break;
    case "REVERSE":
      if (!original || original.kind === "REVERSE" || original.corrections.length) {
        throw new AccessError("INVALID_REVERSAL");
      }
      delta = -original.delta;
      break;
  }
  const balanceAfter = card.balance + delta;
  if (balanceAfter < 0) throw new AccessError("LOW_BALANCE");
  return { delta, balanceAfter, versionAfter: card.version + 1 };
}
