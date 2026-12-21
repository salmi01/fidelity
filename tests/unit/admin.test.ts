import { it, expect } from "vitest";
import { authorized } from "../../src/modules/admin/input";
import { localDay } from "../../src/modules/admin/calendar";
import { state, coverage } from "../../src/modules/admin/terms";

it("exige un identifiant valide explicitement autorisé", () => {
  for (const ids of [undefined, "", "  , ", "user_other", "user_admin2"])
    expect(authorized(ids, "user_admin")).toBe(false);
  expect(authorized("user_admin", null)).toBe(false);
  expect(authorized("admin", "admin")).toBe(false);
  expect(authorized("user_other, user_admin", "user_admin")).toBe(true);
});
it("expire après le dernier jour marocain, y compris pendant le Ramadan", () => {
  const sub = { starts: "2026-01-01", ends: "2026-01-31", trial: true, suspended: false };
  expect(state(sub, localDay(new Date("2026-01-31T22:59:59Z")))).toBe("Essai");
  expect(state(sub, localDay(new Date("2026-01-31T23:00:00Z")))).toBe("Expiré");
  expect(localDay(new Date("2026-03-01T23:30:00Z"))).toBe("2026-03-01");
  expect(state({ ...sub, suspended: true }, "2026-04-01")).toBe("Suspendu");
});
it("conserve les jours payés et borne le 31 janvier", () => {
  expect(coverage(null, "2028-01-31", 1, "2028-01-31").end).toBe("2028-02-29");
  expect(coverage("2026-01-30", "2026-01-03", 1, "2026-01-03")).toEqual({
    start: "2026-01-31",
    end: "2026-02-28",
  });
  expect(coverage("2026-01-31", "2026-03-10", 1, "2026-03-10")).toEqual({
    start: "2026-03-10",
    end: "2026-04-09",
  });
});
