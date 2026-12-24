export function demoLimits(settings: Record<string, string | undefined>, apple = false) {
  const prefix = apple ? "APPLE_WALLET_" : "GOOGLE_WALLET_";
  const setting = (name: string) => settings[prefix + name];
  if (setting("ENABLED") !== "true" || setting("DEMO_ENABLED") !== "true") return null;
  const limits = {
    ip: Number(setting("DEMO_IP_HOUR") ?? 3),
    day: Number(setting("DEMO_DAY") ?? 100),
    minute: Number(setting("DEMO_SESSION_MINUTE") ?? 20),
    actionsIp: Number(setting("DEMO_ACTIONS_IP_HOUR") ?? 120),
    actionsDay: Number(setting("DEMO_ACTIONS_DAY") ?? 3000),
  };
  return Object.values(limits).every(n => Number.isInteger(n) && n > 0 && n <= 1000000) ? limits : null;
}
export type Limits = NonNullable<ReturnType<typeof demoLimits>>;
