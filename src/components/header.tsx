import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ary } from "@/i18n/ary";

export function Header({ children }: { children?: ReactNode }) {
  return <header className="frame header">
    <Link href="/" className="brand" aria-label={ary.home}>
      <Image src="/flower.svg" width={49} height={49} alt="" />
      <span>{ary.brand}</span>
    </Link>
    {children}
  </header>;
}
