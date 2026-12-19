"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Gift, Plus, ScanLine } from "lucide-react";
import { z } from "zod";
import { apiMessage, ary } from "@/i18n/ary";
import { dateFormatter, number, points } from "@/i18n/format";
import { actionInput, reverseInput, type Intent, type ScanInput } from "@/modules/loyalty/input";
import type { CheckoutCard } from "@/modules/loyalty/service";
import { Reader } from "./reader";

const t = ary.scan;
const pendingSchema = z.object({
  key: z.uuid(),
  intent: z.union([actionInput, reverseInput.extend({ kind: z.literal("REVERSE"), operationId: z.uuid() })]),
});
type Pending = z.infer<typeof pendingSchema>;
type Entry = CheckoutCard["history"][number];
type Props = { shop: string; actor: string; timezone: string };

function post(body: unknown, key?: string): RequestInit {
  return {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
    body: JSON.stringify(body),
  };
}

const subscribe = () => () => {};

export function Checkout(props: Props) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return hydrated ? <Register {...props} /> : <p>{ary.loading}</p>;
}

function restore(storage: string) {
  try {
    const stored = sessionStorage.getItem(storage);
    if (stored) return pendingSchema.safeParse(JSON.parse(stored)).data;
  } catch { /* La reprise reste possible en mémoire. */ }
}

function Register({ shop, actor, timezone }: Props) {
  const base = "/api/merchants/" + shop;
  const storage = "checkout:" + actor + ":" + shop;
  const [card, setCard] = useState<CheckoutCard>();
  const [pending, setPending] = useState<Pending | undefined>(() => restore(storage));
  const [confirm, setConfirm] = useState<"earn" | "redeem" | Entry>();
  const [message, setMessage] = useState<string>(pending ? ary.card.offline : "");
  const [success, setSuccess] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);

  function remember(value?: Pending) {
    setPending(value);
    try {
      if (value) sessionStorage.setItem(storage, JSON.stringify(value));
      else sessionStorage.removeItem(storage);
    } catch { /* Stockage désactivé dans ce navigateur. */ }
  }

  async function run(work: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    setSuccess("");
    try { await work(); }
    catch { setMessage(ary.card.offline); }
    finally { locked.current = false; setBusy(false); }
  }

  function read(input: ScanInput) {
    void run(async () => {
      const response = await fetch(base + "/scan", post(input));
      const data = await response.json();
      if (!response.ok) return setMessage([404, 422].includes(response.status) ? t.invalid : apiMessage(data.code));
      setCard(data);
    });
  }

  function send(attempt: Pending) {
    void run(async () => {
      const { key, intent } = attempt;
      remember(attempt);
      setConfirm(undefined);
      const reverse = intent.kind === "REVERSE";
      const path = reverse ? "/" + intent.operationId + "/reverse" : "";
      const body = reverse ? { reason: intent.reason, expectedVersion: intent.expectedVersion } : intent;
      const response = await fetch(base + "/operations" + path, post(body, key));
      const data = await response.json();
      if (response.status >= 500 || response.status === 401 || response.status === 429) {
        return setMessage(response.status >= 500 ? ary.card.offline : apiMessage(data.code));
      }
      if (!response.ok) {
        remember();
        setCard(undefined);
        setConflict(true);
        return setMessage(response.status === 404 ? t.invalid : apiMessage(data.code));
      }
      if (!data.operationId || !data.current) throw new Error();
      remember();
      setCard(data.current);
      setSuccess(reverse ? t.reversed : intent.kind === "EARN" ? t.earned : t.redeemed);
    });
  }

  function submit(intent: Intent) {
    send({ key: crypto.randomUUID(), intent });
  }

  const alert = message && <p role="alert">{message}</p>;
  if (conflict) return <>
    {alert}
    <button className="btn primary" onClick={() => { setConflict(false); setMessage(""); }}>{t.title}</button>
  </>;
  if (pending) return <>
    <strong>{t.kinds[pending.intent.kind]}</strong>
    {alert}
    <button disabled={busy} className="btn primary" onClick={() => send(pending)}>{busy ? ary.loading : ary.retry}</button>
  </>;
  if (!card) return <>
    {alert}
    <Reader busy={busy} read={read} message={setMessage} />
  </>;

  const { cardId, version: expectedVersion } = card;
  const earn = () => submit({ kind: "EARN", cardId, expectedVersion, confirmRecent: card.recent });
  const formatDate = dateFormatter(timezone, "second");
  function older(current: CheckoutCard) {
    void run(async () => {
      const response = await fetch(base + "/operations?cardId=" + cardId + "&before=" + current.before,
        { signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      if (!response.ok) return setMessage(apiMessage(data.code));
      if (data.version !== current.version) {
        setCard(undefined);
        setConflict(true);
        return setMessage(ary.errors.STALE_CARD);
      }
      setCard({ ...data, history: [...current.history, ...data.history] });
    });
  }

  return <>
    <section className="checkout-balance">
      <span>{ary.card.label} · <bdi dir="ltr">•••• {card.suffix}</bdi></span>
      <strong>{t.balance} <bdi dir="ltr">{number.format(card.balance)}/{card.threshold}</bdi></strong>
      <span>{ary.card.gifts} · {number.format(card.rewardsAvailable)}</span>
      <bdi dir="auto">{card.rewardLabel}</bdi>
    </section>
    {alert}
    {success && !confirm && <p role="status">{success}</p>}
    {confirm ? <section className="check-confirm">
      {confirm === "redeem" ? <>
        <strong>{t.confirm(points(card.threshold))}</strong>
        <button className="btn primary" onClick={() => submit({ kind: "REDEEM", cardId, expectedVersion })}>{t.yes}</button>
      </> : confirm === "earn" ? <>
        <strong className="warning">{t.recent}</strong>
        <button className="btn primary" onClick={earn}>{t.again}</button>
      </> : <form noValidate onSubmit={event => {
        event.preventDefault();
        const parsed = reverseInput.safeParse({ reason: new FormData(event.currentTarget).get("reason"), expectedVersion });
        if (!parsed.success) return setMessage(ary.errors.INVALID_INPUT);
        submit({ kind: "REVERSE", operationId: confirm.id, ...parsed.data });
      }}>
        <strong>{t.kinds[confirm.kind]} · <time dir="ltr" dateTime={confirm.createdAt}>{formatDate(new Date(confirm.createdAt))}</time></strong>
        <span>{t.change} <bdi dir="ltr">{confirm.delta < 0 ? "+" : ""}{-confirm.delta}</bdi></span>
        <label htmlFor="reason">{t.reason}</label>
        <input id="reason" name="reason" maxLength={200} dir="auto" autoComplete="off" />
        <button className="btn primary">{t.reverseConfirm}</button>
      </form>}
      <button className="btn" onClick={() => { setConfirm(undefined); setMessage(""); }}>{ary.back}</button>
    </section> : <>
      <button disabled={busy} className="btn primary" onClick={() => card.recent ? setConfirm("earn") : earn()}>
        <Plus aria-hidden />{t.earn}
      </button>
      <button disabled={busy || !card.rewardsAvailable} className="btn gift" onClick={() => setConfirm("redeem")}>
        <Gift aria-hidden />{t.redeem}
      </button>
      <button disabled={busy} className="btn outline" onClick={() => {
        setCard(undefined); setSuccess(""); setMessage("");
      }}><ScanLine aria-hidden />{t.next}</button>
      {!!card.history.length && <details>
        <summary>{t.history}</summary>
        {card.history.map(row => <div key={row.id} className="entry">
          <div>{t.kinds[row.kind]} <bdi dir="ltr">{row.delta > 0 ? "+" : ""}{row.delta}</bdi>
            <small dir="ltr">
              <time dateTime={row.createdAt}>{formatDate(new Date(row.createdAt))}</time>
              {" · "}<bdi dir="ltr">#{row.versionAfter}</bdi>
            </small>
          </div>
          {row.reversible && <button disabled={busy} onClick={() => setConfirm(row)}>{t.reverse}</button>}
        </div>)}
        {card.before && <button disabled={busy} onClick={() => older(card)}>{t.older}</button>}
      </details>}
    </>}
  </>;
}
