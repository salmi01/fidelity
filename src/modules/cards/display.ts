import { ary } from "../../i18n/ary";
import { points } from "../../i18n/format";
import { progress } from "./progress";

export function cardProgress(balance: number, threshold: number) {
  const { current, rewardsAvailable, remaining } = progress(balance, threshold);
  const filled = rewardsAvailable && current === 0 ? threshold : current;
  const next = rewardsAvailable ? ary.card.available : remaining === 1 ? ary.card.one : ary.card.left(points(remaining));
  return { filled, rewardsAvailable, remaining, next, counter: filled + " / " + threshold };
}

export function stampPath(color: string, threshold: number, filled: number) {
  return "/brand/stamps/v1-" + color.slice(1).toLowerCase() + "-" + threshold + "-" + filled + ".png";
}
