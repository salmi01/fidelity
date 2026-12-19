import Link from "next/link";
import type { ReactNode } from "react";
import { ary } from "@/i18n/ary";
import { Brand } from "./brand";

export function Header({ children, inverse = false }: { children?: ReactNode; inverse?: boolean }) {
  return <header className="frame header">
    <Link prefetch={false} href="/" className="brand" aria-label={ary.brand + " · " + ary.home}>
      <Brand variant={inverse ? "dark" : "light"} />
    </Link>
    {children}
  </header>;
}
