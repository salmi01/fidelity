import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/noto-sans-arabic";
import "./globals.css";
import "./loyalty.css";
import { ary } from "@/i18n/ary";

export const metadata: Metadata = {
  title: ary.title,
  metadataBase: new URL("https://cliyan.com"),
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/brand/icon-192.png", sizes: "192x192" },
      { url: "/brand/icon-512.png", sizes: "512x512" },
    ],
    apple: "/brand/apple-touch-icon.png",
  },
  description: ary.description,
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ary" dir="rtl"><body>{children}</body></html>;
}
