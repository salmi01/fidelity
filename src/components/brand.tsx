import Image from "next/image";
import { ary } from "@/i18n/ary";

export const wordmark = { light: "/brand/green.webp", dark: "/brand/cream.webp" };

export function Brand({ variant = "light" }: { variant?: "light" | "dark" | "compact" }) {
  const compact = variant === "compact";
  return <Image className={compact ? "brand-mark" : "wordmark"} dir="ltr"
    src={compact ? "/brand/star.svg" : wordmark[variant]} unoptimized loading="eager"
    width={compact ? 352 : 788} height={compact ? 360 : 307} alt={ary.brand} />;
}
