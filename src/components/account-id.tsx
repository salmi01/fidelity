"use client";

import { useRef, useState } from "react";
import { Copy } from "lucide-react";
import { ary } from "@/i18n/ary";

export function AccountId({ id }: { id: string }) {
  const field = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  async function copy() {
    field.current?.select();
    try {
      await navigator.clipboard.writeText(id);
      setMessage(ary.idCopied);
    } catch {
      setMessage(ary.idManual);
    }
  }
  return <section className="account-id">
    <label htmlFor="user-id">{ary.accountId}</label>
    <input ref={field} id="user-id" dir="ltr" value={id} readOnly onFocus={(e) => e.target.select()} />
    <button type="button" className="flat" onClick={copy}><Copy size={16} aria-hidden />{ary.copyId}</button>
    {message && <p role="status" className={message === ary.idManual ? "warning" : undefined}>{message}</p>}
  </section>;
}
