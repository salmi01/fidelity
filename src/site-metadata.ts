import type { Metadata } from "next";
import { ary } from "@/i18n/ary";

export const origin = "https://cliyan.com";
// Fail closed for local builds and branch previews, even with a copied APP_ORIGIN.
export const published = process.env.NODE_ENV === "production" &&
  process.env.CONTEXT === "production" && process.env.APP_ORIGIN === origin;

export function publicMetadata(path: "/" | "/privacy" | "/terms" | "/contact", title: string, description: string): Metadata {
  const url = origin + path;
  const image = origin + "/brand/social.png";
  const index = published && path === "/";
  return {
    title, description, alternates: { canonical: url },
    robots: { index, follow: index },
    openGraph: {
      title, description, url, type: "website", siteName: ary.brand, locale: "ar_MA",
      images: [{ url: image, width: 1200, height: 630, alt: ary.brand }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
