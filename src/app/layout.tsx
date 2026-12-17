import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/noto-sans-arabic";
import "./globals.css";
import "./loyalty.css";
import { ary } from "@/i18n/ary";

export const metadata: Metadata = {
  title: ary.title,
  icons: { icon: "/flower.svg" },
  description: ary.description,
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ary" dir="rtl"><body>{children}</body></html>;
}
