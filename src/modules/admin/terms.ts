import { z } from "zod";
import { day, localDay, shift } from "./calendar";
export const plans = ["Pilote", "Standard", "Premium"] as const;
export const methods = ["Espèces", "Virement"] as const;
export const states = ["Essai", "Actif", "Expiré", "Suspendu"] as const;
export const terms = z.strictObject({
  plan: z.enum(plans),
  price: z.number().int().min(0).max(999999999),
  starts: day,
  ends: day.nullable(),
  trial: z.boolean(),
});
export type Terms = z.infer<typeof terms>;
export const ymd = (date: Date) => date.toISOString().slice(0, 10);
export const money = (value: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(value / 100);
export function state(
  s: { suspended: boolean; trial: boolean; ends: string | null; starts: string },
  today = localDay(),
) {
  if (s.suspended) return "Suspendu";
  if (s.starts > today || (s.ends && s.ends < today)) return "Expiré";
  return s.trial ? "Essai" : "Actif";
}
// Échéance incluse. Lorsque l'anniversaire n'existe pas, couvrir le dernier jour du mois.
export function coverage(ends: string | null, resume: string, months: number, today: string) {
  const start = ends && ends >= today ? shift(ends, 1) : resume;
  const d = new Date(start);
  if (!Number.isInteger(months) || months < 1 || months > 120) throw new RangeError("Durée invalide");
  const anniversary = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(anniversary.getUTCFullYear(), anniversary.getUTCMonth() + 1, 0));
  const end = d.getUTCDate() > last.getUTCDate() ? ymd(last) : shift(ymd(anniversary), d.getUTCDate() - 2);
  return { start, end };
}
