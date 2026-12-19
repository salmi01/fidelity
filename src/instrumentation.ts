export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { runtimeSettings } = await import("./server/env");
    if (runtimeSettings().GOOGLE_WALLET_ENABLED === "true") {
      const { googleConfig } = await import("./modules/wallet/google");
      googleConfig(process.env);
    }
  }
}
