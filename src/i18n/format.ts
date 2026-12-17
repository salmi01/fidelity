import { ary } from "./ary";

export const locale = "ar-MA-u-nu-latn";
export const number = new Intl.NumberFormat(locale);
export function dateFormatter(timeZone: string, precision: "day" | "minute" | "second") {
  const format = new Intl.DateTimeFormat(locale, {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hourCycle: "h23",
    ...(precision !== "day" && { hour: "2-digit", minute: "2-digit" }),
    ...(precision === "second" && { second: "2-digit" }),
  });
  return (value: Date) => {
    // Les séparateurs ar-MA contiennent des marques RTL qui réordonnent les chiffres.
    const parts = Object.fromEntries(format.formatToParts(value).map(({ type, value }) => [type, value]));
    const date = [parts.day, parts.month, parts.year].join("/");
    if (precision === "day") return date;
    const time = [parts.hour, parts.minute, parts.second].filter(Boolean).join(":");
    return date + " · " + time;
  };
}

export function numericDate(value: Date, timeZone: string) {
  return dateFormatter(timeZone, "day")(value);
}

export function points(count: number): string {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("Invalid quantity");
  if (count <= 2) return ary.points[count]!;
  const suffix = count % 100;
  return number.format(count) + " " + ary.points[suffix >= 3 && suffix <= 10 ? 3 : 4];
}
