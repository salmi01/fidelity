import { z } from "zod";

export const zone = "Africa/Casablanca";
export const day = z.iso.date().refine((s) => s >= "2000-01-01" && s <= "2199-12-31");
const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
export const localDay = (date = new Date()) => formatter.format(date);
export function shift(date: string, days: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function period(range: string, from?: string, to?: string, today = localDay()) {
  if (range === "custom") {
    if (!from || !to || from > to || to > today || to > shift(from, 365)) return null;
    return { from, to };
  }
  return { from: shift(today, 1 - Number(range)), to: today };
}
