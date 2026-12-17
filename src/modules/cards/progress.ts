export function progress(balance: number, threshold: number) {
  const current = balance % threshold;
  return { current, rewardsAvailable: Math.floor(balance / threshold), remaining: threshold - current };
}
