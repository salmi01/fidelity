// Préchargé uniquement dans le second serveur Playwright. Aucun appel à Google.
const db = new URL(process.env.DATABASE_URL);
if (db.hostname !== "127.0.0.1" || db.pathname !== "/dima_test" || process.env.CLERK_RECIPE !== "wallet") {
  throw new Error("Recette Wallet isolée requise");
}
const localFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.href === "https://oauth2.googleapis.com/token") return Response.json({ access_token: "fake" });
  if (url.origin === "https://walletobjects.googleapis.com") {
    const method = options?.method ?? input.method;
    if (url.pathname.endsWith("/loyaltyClass/123456789.cliyan_demo_v1")) {
      if (method !== "GET") throw new Error("Classe de démo en lecture seule");
      return Response.json({ id: "123456789.cliyan_demo_v1", programName: "Cliyan · Démo", reviewStatus: "APPROVED" });
    }
    if (method === "PATCH" && url.pathname.includes("/loyaltyObject/123456789.cliyan_demo_")) return Response.json({});
    return Response.json({}, { status: method === "POST" ? 200 : 404 });
  }
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw new Error("External network disabled");
  return localFetch(input, options);
};
