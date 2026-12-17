"use client";

import Link from "next/link";
import { ScanLine } from "lucide-react";

import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Eye, LockKeyhole, Palette, Save, Store } from "lucide-react";
import { ary, apiMessage } from "@/i18n/ary";
import { points } from "@/i18n/format";
import { programFields, type Program } from "@/modules/programs/input";
import { Pass } from "./pass";
import { Poster } from "./poster";

const t = ary.program;
class ProgramError extends Error {}
const palette = ["#5530BB", "#006555", "#124D9A", "#AB315E", "#D9551D", "#242332"];

type Props = {
  children?: React.ReactNode;
  merchant: { name: string; id: string; slug: string; role: "OWNER" | "STAFF" };
  program: Program;
  origin: string;
};

export function ProgramEditor({ merchant, program, origin, children }: Props) {
  const [active, setActive] = useState(program.status === "ACTIVE");
  const [title, setTitle] = useState(program.title ?? t.defaultTitle);
  const [rewardLabel, setReward] = useState(program.rewardLabel ?? "");
  const [threshold, setThreshold] = useState(String(program.threshold ?? 10));
  const [color, setColor] = useState(program.color ?? palette[0]!);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const [published, setPublished] = useState(program);
  const owner = merchant.role === "OWNER";
  const joinUrl = origin + "/join/" + merchant.slug;
  const fields = { title, rewardLabel, threshold: Number(threshold), color };
  const preview = {
    ...fields,
    title: title.trim() || t.defaultTitle, rewardLabel: rewardLabel.trim() || t.sample,
    threshold: Number.isInteger(fields.threshold) && fields.threshold >= 2 && fields.threshold <= 100
      ? fields.threshold : program.threshold ?? 10,
  };

  async function save(activate: boolean) {
    if (busy) return;
    const valid = programFields.safeParse(fields);
    if (!valid.success) return setError(t.invalid);
    const url = "/api/merchants/" + merchant.id + "/program";
    async function send(path: string, method: string, body: object): Promise<Program> {
      const response = await fetch(path, { method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new ProgramError(apiMessage(result.code));
      return result;
    }
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const draft = await send(url, "PATCH", active ? { title: valid.data.title, color } : valid.data);
      const result = activate ? await send(url + "/activate", "POST", valid.data) : draft;
      setPublished(result);
      setActive(result.status === "ACTIVE");
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof ProgramError ? cause.message : ary.card.offline);
    } finally {
      setBusy(false);
      confirm.current?.close();
    }
  }

  function review(event: FormEvent) {
    event.preventDefault();
    if (active) return void save(false);
    if (!programFields.safeParse(fields).success) return setError(t.invalid);
    setError("");
    confirm.current?.showModal();
  }

  return <>
    <div className="shop-heading">
      <div><Store size={25} aria-hidden /><h1><bdi dir="auto">{merchant.name}</bdi></h1></div>
      <span className={active ? "badge live" : "badge"}>{active ? t.active : t.draft}</span>
    </div>
    {active && <Link className="btn primary scan-link" href={"/app/" + merchant.id + "/scan"}>
      <ScanLine aria-hidden />{ary.scan.title}
    </Link>}
    {children}
    {!owner && !active ? <p>{t.waiting}</p> :
      <div className="studio">
        <div className="studio-tools">
          {active && owner && <Poster offer={programFields.parse({
            title: published.title, color: published.color, rewardLabel: published.rewardLabel, threshold: published.threshold,
          })} name={merchant.name} url={joinUrl} />}
          {owner ? <form className="sheet settings" onSubmit={review} noValidate
            onChange={() => { setSaved(false); setError(""); }}>
            <h2>{active ? t.edit : t.setup}</h2>
            <fieldset disabled={busy}>
              <label htmlFor="title">{t.title}</label>
              <input id="title" dir="auto" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
              <fieldset className="color-options">
                <legend>{t.color}</legend>
                {palette.map((hex, i) => <button type="button" key={hex} aria-label={t.colors[i]} aria-pressed={hex === color}
                  style={{ backgroundColor: hex }} onClick={() => { setColor(hex); setSaved(false); }}>
                  {hex === color && <Check size={19} aria-hidden />}
                </button>)}
                <label className="custom-color" aria-label={t.custom}>
                  <Palette size={20} aria-hidden />
                  <input type="color" aria-label={t.custom} value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} />
                </label>
                <bdi dir="ltr">{color}</bdi>
              </fieldset>
              <label htmlFor="threshold">{t.threshold}</label>
              <div className="count-input">
                <input id="threshold" type="number" inputMode="numeric" dir="ltr" min={2} max={100} step={1}
                  value={threshold} disabled={active} onChange={(e) => setThreshold(e.target.value)} />
                <small>{active ? <LockKeyhole size={17} aria-hidden /> : t.thresholdHint}</small>
              </div>
              <label htmlFor="reward">{t.reward}</label>
              <input id="reward" dir="auto" maxLength={80} placeholder={t.example} disabled={active}
                value={rewardLabel} onChange={(e) => setReward(e.target.value)} />
            </fieldset>
            {active && <small className="fixed"><LockKeyhole size={16} aria-hidden />{t.locked}</small>}
            {error && <p role="alert">{error}</p>}
            {saved && <p className="success" role="status">{t.saved}</p>}
            <div className="actions">
              <button className="btn primary" disabled={busy}>{busy ? ary.loading : active ? t.save : t.review}
                <ArrowLeft size={20} aria-hidden /></button>
              {!active && <button type="button" className="flat" disabled={busy} onClick={() => save(false)}>
                <Save size={17} aria-hidden />{t.draftSave}</button>}
            </div>
          </form> : <a href={joinUrl} className="btn primary">{t.joinPage}</a>}
        </div>
        <aside className="stage">
          <h2><Eye size={19} aria-hidden />{t.preview}</h2>
          <Pass merchantName={merchant.name} fields={preview} preview />
        </aside>
      </div>}
    <dialog ref={confirm} className="sheet confirm" aria-labelledby="confirm-title">
      <h2 id="confirm-title">{t.confirm}</h2>
      <p>{ary.card.rule(points(preview.threshold))} <strong><bdi dir="auto">{preview.rewardLabel}</bdi></strong></p>
      <p className="fixed"><LockKeyhole size={19} aria-hidden />{t.fixed}</p>
      <button className="btn primary" disabled={busy} onClick={() => save(true)}>{busy ? ary.loading : t.activate}</button>
      <button className="flat" disabled={busy} onClick={() => confirm.current?.close()}>{ary.back}</button>
    </dialog>
  </>;
}
