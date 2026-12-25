import { z } from "zod";

export const profileLabels = {
  description: "على المحل", hours: "أوقات الخدمة", address: "فين كاين المحل", phone: "التليفون",
  whatsapp: "الواتساب", maps: "الطريق للمحل", website: "الموقع ديال المحل", instagram: "إنستغرام",
} as const;
export type ProfileKey = keyof typeof profileLabels;
export const profileKeys = Object.keys(profileLabels) as ProfileKey[];
export type PublicProfile = Partial<Record<ProfileKey, string>>;
export type ShopProfile = Partial<Record<ProfileKey, { value: string; visible: boolean }>>;

export const firstNameInput = z.string().trim().max(20)
  .regex(/^(?:[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*)?$/u);

const shortText = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\p{Cc}\p{Bidi_Control}<>]+$/u);
const phone = z.string().max(32).transform(s => s.trim().replace(/[\s().-]/g, "")
  .replace(/^00/, "+").replace(/^0(?=[5-8]\d{8}$)/, "+212"))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/).refine(n => !n.startsWith("+212") || /^\+212[5-8]\d{8}$/.test(n)));
function webLink(kind: "maps" | "instagram" | "website") {
  return shortText(512).refine(value => {
    try {
      const url = new URL(value);
      if (!/^https:\/\//i.test(value) || /[\s\\]/.test(value) || url.protocol !== "https:" || url.username || url.password || url.port) return false;
      if (kind === "maps") return url.hostname === "maps.app.goo.gl" ||
        (/^(www\.|maps\.)?google\.(com|ma)$/.test(url.hostname) && (url.hostname.startsWith("maps.") || /^\/maps(\/|$)/.test(url.pathname)));
      if (kind === "instagram") return /^(www\.)?instagram\.com$/.test(url.hostname);
      return true;
    } catch { return false; }
  });
}
const entry = <T extends z.ZodType<string>>(value: T) => z.strictObject({value, visible: z.boolean()}).optional();
export const shopProfileInput = z.strictObject({
  description: entry(shortText(240)), hours: entry(shortText(180)), address: entry(shortText(180)),
  phone: entry(phone), whatsapp: entry(phone), maps: entry(webLink("maps")),
  website: entry(webLink("website")), instagram: entry(webLink("instagram")),
});

export function publicValues(profile: ShopProfile): PublicProfile {
  return Object.fromEntries(profileKeys.flatMap(key => profile[key]?.visible ? [[key, profile[key]!.value]] : []));
}

export function profileRows(profile: PublicProfile = {}) {
  return profileKeys.flatMap(key => {
    const value = profile[key];
    if (!value || !shopProfileInput.safeParse({[key]:{value,visible:true}}).success) return [];
    const href = key === "phone" ? "tel:" + value : key === "whatsapp" ? "https://wa.me/" + value.slice(1) :
      ["maps","website","instagram"].includes(key) ? value : undefined;
    return [{ key, label: profileLabels[key], value, href }];
  });
}
