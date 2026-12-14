import { ClerkProvider } from "@clerk/nextjs";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" afterSignOutUrl="/">
    {children}
  </ClerkProvider>;
}
