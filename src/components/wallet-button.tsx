"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ary } from "@/i18n/ary";
import { requestCard, CardError } from "./card-browser";

export function WalletButton({ id }: { id: string }) {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const { url } = await requestCard<{ url: string }>("cards/" + id + "/wallet/google", {});
      if (!/^https:\/\/pay\.google\.com\/gp\/v\/save\/[\w.-]+$/.test(url)) throw new Error();
      window.location.assign(url);
    } catch (cause) {
      setError(cause instanceof CardError ? cause.message : ary.errors.WALLET_UNAVAILABLE);
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }
  return <div className="wallet-option">
    <button type="button" onClick={add} disabled={busy} aria-busy={busy} aria-label={ary.wallet.add}>
      <Image src="/ar_add_to_google_wallet_wallet-button.svg" alt="" width={312} height={50} unoptimized />
    </button>
    {busy && <span role="status">{ary.loading}</span>}
    {error && <p role="alert">{error}</p>}
    <small>{ary.wallet.delay}</small>
  </div>;
}
