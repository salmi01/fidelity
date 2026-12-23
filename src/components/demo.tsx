"use client";

import { ArrowLeft, ChevronDown, Gift, Plus, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ary } from "@/i18n/ary";
import { site } from "@/i18n/site";
import { advance, balance, designSchema, example, nextAction, type DemoDesign, type Snapshot, type Step } from "@/modules/demo/model";
import { sectors, type Sector } from "@/modules/programs/input";
import { catalog, presentation } from "@/modules/programs/presentation";
import { AppleButton } from "./apple-button";
import { Brand } from "./brand";
import { Pass } from "./pass";
import { Stamp } from "./stamp";
import { rememberDemo, savedDemo, sendDemo } from "./demo-wallet";

const Options = dynamic(() => import("./demo-options"), { loading: () => <span role="status">{ary.loading}</span> });
const t = site.demo;
const start = example("cafe");
const draft = (design: DemoDesign) => ({ ...design, threshold: String(design.threshold) });
const initial = { ...draft(start), merchantName: "" };

export function Demo({ wallet, apple }: { wallet: boolean; apple: boolean }) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (apple) fetch("/api/demo/apple",{cache:"no-store"}).then(r => r.json())
      .then(r => setAvailable(r.available === true)).catch(() => {});
  },[apple]);
  const [ready, setReady] = useState(false);
  const [design, setDesign] = useState(start);
  const [values, setValues] = useState(initial);
  const [step, setStep] = useState<Step>(0);
  const [expanded, setExpanded] = useState(false);
  const [session, setSession] = useState<Snapshot>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const phone = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const [manualUrl, setManualUrl] = useState<string>();

  function restore(state: Snapshot) {
    setSession(state);
    setDesign(state.design);
    setValues(draft(state.design));
    setStep(state.step);
    setExpanded(false);
  }

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const saved = savedDemo();
      if (saved && (saved.apple ? apple : wallet)) {
        restore(saved);
        if (location.hash === "#demo-card") requestAnimationFrame(() => phone.current?.scrollIntoView({ block: "center" }));
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [wallet,apple]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      setSession(undefined);
      setManualUrl(undefined);
      rememberDemo();
      setMessage(t.expired);
    }, Math.max(0, Date.parse(session.expires) - Date.now()));
    return () => clearTimeout(timer);
  }, [session]);

  const validate = (v: typeof values) => designSchema.safeParse({ ...v,
    merchantName: v.merchantName.trim() || t.example,
    threshold: /^[0-9]{1,3}$/.test(v.threshold) ? Number(v.threshold) : NaN });
  const validation = validate(values);
  const errors = new Set(validation.error?.issues.map(issue => String(issue.path[0])));
  function change(update: Partial<typeof values>) {
    const next = { ...values, ...update };
    setValues(next);
    const result = validate(next);
    if (result.success) {
      setDesign(result.data);
      if (result.data.threshold !== design.threshold || update.sector) setStep(0);
    }
    setMessage("");
  }

  function select(sector: Sector) {
    if (sector === values.sector) return;
    const defaults = draft(example(values.sector));
    if ((defaults.rewardLabel !== values.rewardLabel || defaults.threshold !== values.threshold ||
      defaults.color !== values.color) && !window.confirm(t.change)) return;
    change({ ...draft(example(sector)), merchantName: values.merchantName });
  }

  function reset(clear: boolean) {
    setSession(undefined);
    rememberDemo();
    setManualUrl(undefined);
    setStep(0);
    setExpanded(false);
    setMessage("");
    if (clear) {
      setDesign(start);
      setValues(initial);
    }
    requestAnimationFrame(() => editor.current?.focus());
  }

  async function linked(action: "open" | "visit" | "give" | "restart" | "end", clear = false, useApple = !!session?.apple) {
    if (locked.current) return;
    if (action === "end" && !window.confirm(t.confirmEnd)) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    setManualUrl(undefined);
    async function request() {
      let current = session;
      if (!current) {
        const prepared = await sendDemo({ action: "prepare", design, step },useApple);
        current = prepared.state!;
        restore(current);
        rememberDemo(current);
        // Un autre onglet a déjà réservé ce navigateur. Montrer le design avant de partir.
        if ((Object.keys(design) as (keyof DemoDesign)[]).some(key => current!.design[key] !== design[key]) || current.step !== step) {
          setMessage(t.stale);
          return;
        }
      }
      const result = await sendDemo({ action, key: crypto.randomUUID(),
        generation: current.generation, version: current.version },useApple);
      if (result.ended) return reset(clear);
      const state = result.state!;
      restore(state);
      const stored = rememberDemo(state);
      if (result.stale) setMessage(t.stale);
      else if (useApple && action === "open") {
        history.replaceState(history.state, "", "#demo-card");
        const form = document.createElement("form");
        form.method = "post";
        form.action = "/api/demo/apple?generation="+state.generation;
        document.body.append(form);
        form.submit();
        form.remove();
      } else if (result.url) {
        if (!stored) return setManualUrl(result.url);
        history.replaceState(history.state, "", "#demo-card");
        window.location.assign(result.url);
      } else if (action === "open") setMessage(t.walletOff);
    }
    try {
      // Le verrou couvre aussi la première réponse Set-Cookie entre deux onglets.
      if (navigator.locks) await navigator.locks.request("cliyan-demo", request);
      else await request();
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "SESSION_INVALID") {
        rememberDemo();
        setSession(undefined);
        setMessage(t.expired);
      } else setMessage(code === "RATE_LIMITED" ? t.limited : t.failed);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  const score = balance(design.threshold, step);
  const status = [t.two, t.one, t.win, t.done][step]!;
  const Action = step === 3 ? RotateCcw : step === 2 ? Gift : Plus;
  const fields = presentation({ ...design, icon: catalog[design.sector][1], logoId: null, title: ary.program.defaultTitle });
  const invalid = !validation.success;

  return <>
    <div className="demo-editor" id="demo" ref={editor} tabIndex={-1}>
      {session ? <div className="demo-linked">
        <p>{t.linked}</p>
        <button disabled={busy} onClick={() => linked("end")}><SlidersHorizontal size={18} aria-hidden />{t.end}</button>
      </div> : <fieldset disabled={!ready || busy}>
        <label htmlFor="demo-name">{t.shop}</label>
        <input id="demo-name" autoComplete="off" dir="auto" maxLength={36} spellCheck={false} aria-invalid={errors.has("merchantName")}
          placeholder={t.example} value={values.merchantName} onChange={e => change({ merchantName: e.target.value })} />
        {errors.has("merchantName") && <span role="alert">{t.invalidName}</span>}
        <fieldset className="sectors">
          <legend>{ary.program.activity}</legend>
          <div>{sectors.map((sector, i) =>
            <button type="button" key={sector} aria-pressed={values.sector === sector}
              aria-label={ary.program.sectors[sector]} onClick={() => select(sector)}>
              <Stamp icon={catalog[sector][1]} size={19} />{t.sectors[i]}
            </button>)}</div>
        </fieldset>
        <button type="button" className="demo-toggle" aria-expanded={expanded} aria-controls="demo-options"
          onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={17} aria-hidden />{ary.program.edit}<ChevronDown size={19} aria-hidden />
        </button>
        <div id="demo-options">{expanded && <Options values={values} change={change} errors={errors} />}</div>
      </fieldset>}
      <a className="demo-back" href="#demo-card">{t.preview}</a>
      <button type="button" className="demo-clear" disabled={!ready || busy} onClick={() => session ? linked("end", true) : reset(true)}>
        <X size={16} aria-hidden />{t.clear}
      </button>
    </div>
    <div className="showcase">
      <div className="device" ref={phone} id="demo-card" tabIndex={-1}>
        <div className="device-top"><Brand /></div>
        <div aria-live="polite" aria-atomic="true">
          <Pass fields={fields} preview={{ balance: score, format: "web" }} demo={{ label: t.label, status }} />
        </div>
        <button className="btn saffron simulate" type="button" disabled={!ready || invalid}
          aria-disabled={busy || invalid || !ready} onClick={event => {
            if (busy || event.detail > 1) return;
            if (session) void linked(nextAction(step));
            else setStep(advance(step));
          }}>
          {ready ? <><Action aria-hidden size={21} />{step === 3 ? t.reset : step === 2 ? t.give : t.add}</> : t.offline}
        </button>
        {available && ready && !invalid && (!session || session.apple) && <div className="wallet-option">
          <AppleButton disabled={busy} onClick={() => linked("open",false,true)} />
          <small>{ary.wallet.demo}</small>
        </div>}
        {wallet && !session?.apple && ready && !invalid ? <div className="wallet-option">
          {manualUrl ? <a href={manualUrl} target="_blank" rel="noreferrer">{ary.wallet.add}</a> :
            <button type="button" disabled={busy} aria-label={ary.wallet.add} onClick={() => linked("open")}>
              <Image src="/ar_add_to_google_wallet_wallet-button.svg" alt="" width={312} height={50} unoptimized />
            </button>}
          <small>{t.walletHint} {t.walletInfo}</small>
        </div> : !wallet && !available && <small>{t.walletOff}</small>}
        <div role="status" className="demo-message">{busy ? ary.loading : message || (session?.pending && t.pending)}</div>
        {session && (session.apple || message === t.limited || message === t.failed) &&
          <button onClick={() => { setSession(undefined); rememberDemo(); setMessage(""); }}>{t.web}</button>}
        <a className={"btn " + (step === 3 ? "primary" : "outline")} href="/sign-up">{t.signup}<ArrowLeft size={18} aria-hidden /></a>
        <small>{site.pilot}</small>
      </div>
    </div>
  </>;
}
