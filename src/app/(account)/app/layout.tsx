import { Header } from "@/components/header";
import { SignOut } from "@/components/sign-out";
import type { ReactNode } from "react";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <><Header><SignOut /></Header>{children}</>;
}
