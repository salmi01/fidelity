"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiMessage, ary } from "@/i18n/ary";
import { merchantId, merchantName } from "@/modules/merchants/input";

export function MerchantForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const name = merchantName.safeParse(new FormData(e.currentTarget).get("name"));
    if (!name.success) return setError(ary.nameError);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/merchants", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.data }),
      });
      const body = await response.json();
      if (!response.ok) return setError(apiMessage(body.code));
      router.push("/app/" + merchantId.parse(body.id));
    } catch {
      setError(ary.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return <form noValidate onSubmit={submit}>
    <label htmlFor="name">{ary.merchantName}</label>
    <input id="name" name="name" required dir="auto" autoComplete="organization" maxLength={80} aria-describedby="info" />
    <small id="info">{ary.morocco}</small>
    {error && <p role="alert">{error}</p>}
    <button className="btn primary" disabled={busy}>{busy ? ary.loading : ary.create}<Plus aria-hidden /></button>
  </form>;
}
