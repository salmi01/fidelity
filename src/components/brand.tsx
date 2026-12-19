import Image from "next/image";
import { ary } from "@/i18n/ary";

export function Brand({ variant = "light" }: { variant?: "light" | "dark" | "compact" }) {
  const compact = variant === "compact";
  const asset = compact ? "mark" : variant === "dark" ? "logo-inverse" : "logo";
  return <Image className={compact ? "brand-mark" : "wordmark"} dir="ltr"
    src={`/brand/cliyan-${asset}.svg`} unoptimized loading="eager"
    width={compact ? 68 : 168} height={compact ? 38 : 40} alt={ary.brand} />;
}
