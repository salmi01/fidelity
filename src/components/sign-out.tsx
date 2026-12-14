"use client";

import { useClerk } from "@clerk/nextjs";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { ary } from "@/i18n/ary";

export function SignOut() {
  const clerk = useClerk();
  const [failed, setFailed] = useState(false);
  return <div>
    <button className="btn outline" onClick={async () => {
      try { await clerk.signOut({ redirectUrl: "/" }); }
      catch { setFailed(true); }
    }}>{ary.signOut}<LogOut size={18} aria-hidden /></button>
    {failed && <p role="alert">{ary.unavailable}</p>}
  </div>;
}
