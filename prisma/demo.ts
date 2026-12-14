export const demo = [
  { id: "51c91c28-e271-4477-9eb0-c10ffbba1001", slug: "demo-nakhil", name: "Café النخيل",
    owner: "user_demoOwnerA", staff: "user_demoStaffA" },
  { id: "51c91c28-e271-4477-9eb0-c10ffbba1002", slug: "demo-yasmin", name: "مخبزة الياسمين",
    owner: "user_demoOwnerB", staff: "user_demoStaffB" },
] as const;

export function localDatabase(value: string | undefined, testOnly = false) {
  if (!value) throw new Error("Connexion locale manquante");
  const url = new URL(value);
  const allowed = testOnly ? ["/dima_test"] : ["/dima_local", "/dima_test"];
  if (url.protocol !== "postgresql:" || url.hostname !== "127.0.0.1" ||
      !allowed.includes(url.pathname) || url.search || url.hash) {
    throw new Error("Base locale dédiée obligatoire");
  }
  return value;
}
