export function demoLimits(env: Record<string, string | undefined>) {
  if (env.GOOGLE_WALLET_ENABLED !== "true" || env.GOOGLE_WALLET_DEMO_ENABLED !== "true") return null;
  const limits = {
    ip: Number(env.GOOGLE_WALLET_DEMO_IP_HOUR ?? 3),
    day: Number(env.GOOGLE_WALLET_DEMO_DAY ?? 100),
    minute: Number(env.GOOGLE_WALLET_DEMO_SESSION_MINUTE ?? 20),
    actionsIp: Number(env.GOOGLE_WALLET_DEMO_ACTIONS_IP_HOUR ?? 120),
    actionsDay: Number(env.GOOGLE_WALLET_DEMO_ACTIONS_DAY ?? 3000),
  };
  return Object.values(limits).every(n => Number.isInteger(n) && n > 0 && n <= 1000000) ? limits : null;
}
export type Limits = NonNullable<ReturnType<typeof demoLimits>>;
