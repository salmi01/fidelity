import { ary } from "../../i18n/ary";
import { hexColor, logoPath, type Program, type ProgramFields, type Design, type Sector, type Stamp } from "./input";

const t = ary.program;
export const palette = ["#5530BB", "#006555", "#124D9A", "#AB315E", "#D9551D", "#242332"];
export const defaults = { sector: null, icon: null, color: "#0E3E2E", logoId: null };

export const catalog = {
  cafe: ["#673F2A", "cup", 9],
  snack: ["#A83A12", "burger", 7],
  restaurant: ["#802E43", "utensils", 8],
  barber: ["#203449", "scissors", 5],
  beauty: ["#914065", "flower", 6],
  wash: ["#075D83", "car", 6],
  bakery: ["#945522", "croissant", 10],
  clothing: ["#40355E", "hanger", 5],
  perfume: ["#69345D", "bottle", 5],
  general: ["#0E3E2E", "gift", 10],
} as const satisfies Record<Sector, readonly [string, Stamp, number]>;

export function modelFields(sector: Sector, includeRules: boolean) {
  const [color, icon, threshold] = catalog[sector];
  return { sector, color, icon, ...(includeRules ? { threshold: String(threshold), rewardLabel: t.suggestions[sector] } : {}) };
}

export type Presentation = ProgramFields & Design & { merchantName: string };
export function presentation(fields: Partial<Program> | Presentation): Presentation {
  // Ne jamais relire le catalogue pour résoudre un design sauvegardé.
  const threshold = fields.threshold ?? 10;
  return {
    merchantName: fields.merchantName?.trim() || ary.program.name,
    title: fields.title?.trim() || t.defaultTitle,
    rewardLabel: fields.rewardLabel?.trim() || t.sample,
    threshold: Number.isInteger(threshold) && threshold >= 2 && threshold <= 100 ? threshold : 10,
    color: fields.color && hexColor.safeParse(fields.color).success ? fields.color : defaults.color,
    icon: fields.icon ?? null,
    logoId: fields.logoId ?? null,
  };
}

export function editorValues(program: Program) {
  const card = presentation(program);
  return { ...card, rewardLabel: program.rewardLabel ?? "", sector: program.sector, threshold: String(card.threshold) };
}

export function logoSource(id: string | null, draftUrl?: string) {
  return id ? draftUrl ? draftUrl + "/logo?v=" + id : logoPath(id) : undefined;
}
