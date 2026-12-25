"use client";

import { Check, Copy, Expand, Link as LinkIcon, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ary } from "@/i18n/ary";
import type { WebCard } from "@/modules/cards/service";
import { CardError, failure, getCard, remember, requestCard } from "./card-browser";
import { points } from "@/i18n/format";
import { ProfileDetails } from "./profile-details";
import { Pass } from "./pass";
import { QRCodeSVG } from "qrcode.react";
import { AppleButton } from "./apple-button";
import { WalletButton } from "./wallet-button";

function PersonalQr({ qr }: { qr: string }) {
  return <QRCodeSVG value={qr} size={320} level="M" marginSize={4} title={ary.card.code} role="img" />;
}

const t = ary.card;

function PrivateLink({ url }: { url: string }) {
  const [result, setResult] = useState<"copied" | "manualCopy">();
  const input = useRef<HTMLInputElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      input.current?.select();
      setResult("manualCopy");
    }
  }
  return <div className="sheet private">
    <p>{t.warning}</p>
    <details>
      <summary><LinkIcon size={18} aria-hidden />{t.keep}</summary>
      <strong>{t.private}</strong>
      <input ref={input} type="text" dir="ltr" aria-label={t.link} readOnly value={url} onFocus={(e) => e.target.select()} />
      <button className="btn primary" onClick={copy}>
        {result === "copied" ? <Check aria-hidden /> : <Copy size={18} aria-hidden />}{t.copy}
      </button>
      {result && <p role="status" className={result === "manualCopy" ? "warning" : undefined}>{t[result]}</p>}
    </details>
  </div>;
}

export function CardView({ id, walletEnabled, apple }: { apple: boolean; id: string; walletEnabled: boolean }) {
  const [card, setCard] = useState<WebCard>();
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(false);
  const initialized = useRef(false);
  const retrySecret = useRef<string | null>(null);

  const refresh = useCallback(async (manual = false) => {
    if (request.current) return;
    request.current = true;
    if (manual) setBusy(true);
    try {
      if (retrySecret.current) {
        const recovered = await requestCard<{ cardId: string }>("cards/recover", { token: retrySecret.current });
        if (recovered.cardId !== id) throw new CardError("RECOVERY_INVALID");
        setLink(location.origin + location.pathname + "#recover=" + retrySecret.current);
        retrySecret.current = null;
      }
      const next = await getCard(id);
      setCard(next);
      setMessage(remember(next.programId, id) ? (manual ? t.refreshed : "") : t.blockedStorage);
      setError("");
    } catch (cause) {
      if (cause instanceof CardError && (cause.code === "SESSION_INVALID" || cause.code === "RECOVERY_INVALID")) {
        dialog.current?.close();
        setCard(undefined);
      }
      setError(failure(cause));
      setMessage("");
    } finally {
      request.current = false;
      setBusy(false);
    }
  }, [id]);

  useEffect(() => {
    function load() {
      if (initialized.current && !location.hash) return;
      initialized.current = true;
      const params = new URLSearchParams(location.hash.slice(1));
      if (location.hash) history.replaceState(history.state, "", location.pathname);
      const secret = params.get("save");
      if (secret && /^[\w-]{43}$/.test(secret)) setLink(location.origin + location.pathname + "#recover=" + secret);
      retrySecret.current = params.get("recover");
      void refresh();
    }
    load();
    window.addEventListener("hashchange", load);
    const onVisible = () => { if (!document.hidden && !retrySecret.current) void refresh(); };
    const onReturn = (event: PageTransitionEvent) => { if (event.persisted) onVisible(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("hashchange", load);
    };
  }, [refresh]);

  useEffect(() => {
    if (!presenting) return;
    const timers = [3000, 7000, 12000, 20000].map((delay) =>
      window.setTimeout(() => { if (!document.hidden) void refresh(); }, delay));
    return () => timers.forEach(clearTimeout);
  }, [presenting, refresh]);

  return <main className="customer">
    <div className="card-tools">
      <h1>{t.label}</h1>
      <button className="flat" onClick={() => refresh(true)} disabled={busy}>
        <RefreshCw size={17} aria-hidden />{busy ? ary.loading : t.refresh}
      </button>
    </div>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status" className={message === t.blockedStorage ? "warning" : undefined}>{message}</p>}
    {!card && <p>{error ? t.access : ary.loading}</p>}
    {card && <Pass fields={card} card={card}>
      <button className="personal" aria-label={t.present} onClick={() => {
        dialog.current?.showModal();
        setPresenting(true);
      }}>
        <PersonalQr qr={card.qr} />
        <Expand size={18} aria-hidden />
      </button>
    </Pass>}
    {card && (apple || walletEnabled) && <div className="wallet-choices">
      {apple && <form method="post" action={"/api/cards/"+id+"/wallet/apple"} className="wallet-option">
        <AppleButton /><small>{ary.wallet.hint}</small>
      </form>}
      {walletEnabled && <WalletButton id={id} />}
    </div>}
    {card && <>
      <section className="sheet shop-details">
        <h3>كيفاش كتخدم الكارط</h3>
        <p>{ary.wallet.rule(points(card.threshold),card.rewardLabel)}</p>
        <div>رقم العضوية · <bdi dir="ltr">{card.memberId}</bdi></div>
        {card.firstName && <p>السّمية · <bdi>{card.firstName}</bdi></p>}
        <details><summary>بدّل ولا مسح السّمية</summary>
          <form key={card.firstName ?? ""} onSubmit={async event => {
            event.preventDefault();
            const firstName = new FormData(event.currentTarget).get("firstName");
            setBusy(true);
            try { setCard(await requestCard<WebCard>("cards/"+id,{firstName})); setError(""); setMessage(ary.program.saved); }
            catch (cause) { setError(failure(cause)); }
            finally { setBusy(false); }
          }}>
            <label>السّمية (خلّيها خاوية باش تمسحها)
              <input name="firstName" maxLength={20} autoComplete="given-name" dir="auto" defaultValue={card.firstName ?? ""}/>
            </label>
            <button className="btn outline" disabled={busy}>{ary.program.save}</button>
          </form>
        </details>
      </section>
      <ProfileDetails profile={card.profile} />
    </>}
    {link && <PrivateLink url={link} />}
    <dialog className="sheet present" ref={dialog} aria-label={t.show} onClose={() => setPresenting(false)}>
      {card && <>
        <strong>{t.show}</strong>
        <PersonalQr qr={card.qr} />
        <bdi className="manual" dir="ltr">{card.lookupCode}</bdi>
        <button className="flat" onClick={() => dialog.current?.close()}><X size={20} aria-hidden />{t.close}</button>
      </>}
    </dialog>
  </main>;
}
