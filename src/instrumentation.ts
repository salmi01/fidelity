export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { runtimeSettings } = await import("./server/env");
    runtimeSettings();
  }
}
