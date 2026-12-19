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
    return Response.json({}, { status: method === "PATCH" ? 404 : 200 });
  }
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw new Error("External network disabled");
  return localFetch(input, options);
};
