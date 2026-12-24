import Image from "next/image";
import { ary } from "@/i18n/ary";

export function AppleButton({ disabled, onClick }: { disabled?: boolean; onClick?: () => void }) {
  return <button type={onClick ? "button" : "submit"} aria-label={ary.wallet.apple} disabled={disabled} onClick={onClick}>
    <Image src="/apple-wallet.svg" alt="" width={162} height={50} unoptimized />
  </button>;
}
