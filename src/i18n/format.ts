import { ary } from "./ary";

export const locale = "ar-MA-u-nu-latn";
export const number = new Intl.NumberFormat(locale);
export function numericDate(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone,
  }).format(value);
}

export function points(count: number): string {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("Invalid quantity");
  if (count <= 2) return ary.points[count]!;
  const suffix = count % 100;
  return number.format(count) + " " + ary.points[suffix >= 3 && suffix <= 10 ? 3 : 4];
}
