import { defineConfig } from "@playwright/test";

const baseURL = process.env.APP_ORIGIN;
if (!baseURL || !/^http:\/\/localhost:\d+$/.test(baseURL) || !process.env.CLERK_RECIPE) {
  throw new Error("Exécuter pnpm test:local pour isoler PostgreSQL et les sessions");
}

export default defineConfig({
  testDir: "./tests/browser",
  outputDir: "test-results/" + new URL(baseURL).port,
  testMatch: process.env.CLERK_RECIPE === "live" ? "live.spec.ts" : "foundation.spec.ts",
  workers: 1,
  reporter: "list",
  timeout: 45000,
  use: {
    baseURL,
    locale: "fr-FR",
    channel: process.env.PW_CHANNEL || undefined,
    trace: "off",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H localhost -p " + new URL(baseURL).port,
    url: baseURL, reuseExistingServer: false, timeout: 60000,
    env: { TEST_SIGNING_KEY: "", TEST_OPERATOR_URL: "" },
  },
});
