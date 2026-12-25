"use client";

import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { points } from "@/i18n/format";
import { ary } from "@/i18n/ary";
import type { Offer } from "@/modules/programs/input";
import { CardError, failure, getCard, remember, remembered, requestCard } from "./card-browser";
import { LegalLinks } from "./legal-links";
import { ProfileDetails } from "./profile-details";
import { Pass } from "./pass";

const t = ary.card;

export function Join({ offer, slug }: { offer: Offer; slug: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  const [firstName, setFirstName] = useState("");

  async function open(name: string) {
    const existing = remembered(offer.programId);
    if (existing) {
      try {
        const card = await getCard(existing);
        if (card.programId === offer.programId) {
          window.location.replace("/card/" + existing);
          return;
        }
      } catch (cause) {
        if (!(cause instanceof CardError && cause.code === "SESSION_INVALID")) throw cause;
        if (!expired) {
          setExpired(true);
          setBusy(false);
          return;
        }
      }
    }
    const card = await requestCard<{ cardId: string; programId: string; recovery: string }>("join/" + slug, {firstName: name});
    remember(card.programId, card.cardId);
    // Le secret transite uniquement dans le fragment, effacé par la page carte.
    window.location.replace("/card/" + card.cardId + "#save=" + card.recovery);
  }

  async function join(name: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (navigator.locks) await navigator.locks.request("dima-" + offer.programId, () => open(name));
      else await open(name);
    } catch (cause) {
      setError(failure(cause));
      setBusy(false);
    }
  }

  return <main className="customer join">
    <h1>{t.label}</h1>
    <Pass fields={offer} />
    <p>{ary.wallet.rule(points(offer.threshold),offer.rewardLabel)}</p>
    <p>{t.joinInfo}</p>
    {expired && <p role="alert">{t.lost}</p>}
    {error && <p role="alert">{error}</p>}
    <label htmlFor="given-name">السّمية ديالك (اختيارية)</label>
    <input id="given-name" autoComplete="given-name" maxLength={20} dir="auto" value={firstName} onChange={e => setFirstName(e.target.value)} />
    <button className="btn primary" onClick={() => join(firstName)} disabled={busy}>
      {busy ? ary.loading : expired ? t.new : t.join}<ArrowLeft size={20} aria-hidden />
    </button>
    <button className="flat" disabled={busy} onClick={() => join("")}>كمل بلا سمية</button>
    <ProfileDetails profile={offer.profile} />
    <LegalLinks />
  </main>;
}
