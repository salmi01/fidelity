// Uniquement dans le serveur local de recette, après validation des JWT par Clerk.
if (process.env.CLERK_RECIPE !== "local" || new URL(process.env.DATABASE_URL).hostname !== "127.0.0.1")
  throw Error("Test local requis");
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "api.clerk.com" && url.pathname.startsWith("/v1/users")) {
    const ids = url.searchParams.getAll("user_id");
    const data = ["user_noShop", "user_demoOwnerA", "user_demoStaffA"]
      .filter((id) => !ids.length || ids.includes(id))
      .map((id) => ({
        object: "user",
        id,
        first_name: id,
        last_name: "Test",
        created_at: Date.now(),
        last_sign_in_at: null,
        email_addresses: [],
        phone_numbers: [],
        web3_wallets: [],
        external_accounts: [],
        enterprise_accounts: [],
        passkeys: [],
      }));
    if (url.pathname.endsWith("/count"))
      return Response.json({ object: "total_count", total_count: data.length });
    return Response.json(data, { headers: { "x-total-count": String(data.length) } });
  }
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw Error("External network disabled");
  return original(input, init);
};
