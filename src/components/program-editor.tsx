"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Eye, ImagePlus, LockKeyhole, Palette, RotateCcw, Save, ScanLine, Trash2 } from "lucide-react";
import { ary, apiMessage } from "@/i18n/ary";
import { points } from "@/i18n/format";
import { merchantName } from "@/modules/merchants/input";
import { icons, maxLogoBytes, programFields, sectors, type Program, type Sector } from "@/modules/programs/input";
import { catalog, defaults, editorValues, logoSource, modelFields, palette, presentation } from "@/modules/programs/presentation";
import { publicValues, shopProfileInput } from "@/modules/merchants/profile";
import { ProfileEditor } from "./profile-editor";
import { Poster } from "./poster";
import { ProgramPreview } from "./program-preview";
import { Stamp } from "./stamp";

const t = ary.program;
type Props = {
  children?: React.ReactNode;
  merchant: { name: string; id: string; slug: string; role: "OWNER" | "STAFF" };
  program: Program;
  origin: string;
};
type Values = ReturnType<typeof editorValues>;
class ProgramError extends Error {}

async function send(url: string, method: "PATCH" | "POST", body: object): Promise<Program> {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new ProgramError(result.code);
  return result;
}

function localLogo(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (!file.size || file.size > maxLogoBytes || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      reject();
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject();
    reader.onload = () => {
      const image = new window.Image();
      image.src = String(reader.result);
      image.decode().then(() => {
        if (image.naturalWidth * image.naturalHeight > 16_000_000) reject();
        else resolve(String(reader.result));
      }, reject);
    };
    reader.readAsDataURL(file);
  });
}

export function ProgramEditor({ merchant, program, origin, children }: Props) {
  const [published, setPublished] = useState(program);
  const [profileBase, setProfileBase] = useState(program.profile ?? {});
  const [profile, setProfile] = useState(program.profile ?? {});
  const [values, setValues] = useState(() => editorValues(program));
  const [upload, setUpload] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logoError, setLogoError] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [saved, setSaved] = useState(false);
  const [model, setModel] = useState<Sector>("general");
  const [rulesEdited, setRulesEdited] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const reset = useRef<HTMLDialogElement>(null);
  const choice = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const owner = merchant.role === "OWNER";
  const active = published.status === "ACTIVE";
  const joinUrl = origin + "/join/" + merchant.slug;
  const url = "/api/merchants/" + merchant.id + "/program";
  const baseline = editorValues(published);
  const dirty = !!upload || (Object.keys(baseline) as (keyof Values)[]).some(key => values[key] !== baseline[key]);
  const logo = upload ?? logoSource(values.logoId, active ? undefined : url);
  const preview = presentation({ ...values, threshold: Number(values.threshold) });
  const fields = programFields.safeParse({ title: values.title, color: values.color,
    threshold: Number(values.threshold), rewardLabel: values.rewardLabel });

  const profileDirty = JSON.stringify(profile) !== JSON.stringify(profileBase);
  useEffect(() => {
    if (!dirty && !profileDirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, profileDirty]);

  function change(patch: Partial<Values>) {
    setSaved(false);
    if (!conflict) setError("");
    if ("threshold" in patch || "rewardLabel" in patch) setRulesEdited(true);
    if ("logoId" in patch) { setUpload(undefined); setLogoError(false); }
    setValues(current => ({ ...current, ...patch }));
  }

  function restore(next: Program) {
    if (!profileDirty) {
      setProfileBase(next.profile ?? {});
      setProfile(next.profile ?? {});
    }
    setPublished(next);
    setValues(editorValues(next));
    setUpload(undefined);
    setLogoError(false);
    setRulesEdited(false);
    setConflict(false);
    setSaved(false);
    setError("");
  }

  function applyModel(sector: Sector, rules: boolean) {
    const model = modelFields(sector, rules);
    const previousColor = values.sector ? catalog[values.sector][0] : defaults.color;
    change({...model, color: values.color === previousColor && !published.color ? model.color : values.color});
  }

  function selectModel(sector: Sector) {
    if (!active && (rulesEdited || published.rewardLabel || published.threshold !== null)) {
      setModel(sector);
      choice.current?.showModal();
    } else applyModel(sector, !active);
  }

  async function importLogo(selected?: File) {
    if (!selected) return;
    setBusy(true);
    setLogoError(false);
    try {
      const data = await localLogo(selected);
      change({});
      setUpload(data);
    } catch {
      setLogoError(true);
    } finally {
      setBusy(false);
    }
  }

  async function reload() {
    setBusy(true);
    try {
      const response = await fetch(url, { cache: "no-store" });
      const next = await response.json();
      if (response.ok) restore(next);
      else setError(apiMessage(next.code));
    } catch {
      setError(ary.card.offline);
    } finally {
      setBusy(false);
    }
  }

  async function save(activate: boolean) {
    if (busy || conflict) return;
    const name = merchantName.safeParse(values.merchantName);
    if (!fields.success || !name.success) return setError(t.invalid);
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      let current = published;
      if (dirty || !published.title || !published.color || !published.threshold) {
        current = await send(url, "PATCH", {
          ...(active ? { title: fields.data.title, color: fields.data.color } : fields.data),
          revision: published.revision, merchantName: name.data, sector: values.sector, icon: values.icon,
          ...(upload ? { logo: upload } : { logoId: values.logoId }),
        });
        restore(current);
      }
      if (activate) {
        current = await send(url + "/activate", "POST", { ...fields.data, revision: current.revision,
          sector: current.sector, icon: current.icon, logoId: current.logoId });
        restore(current);
      }
      setSaved(true);
    } catch (cause) {
      if (cause instanceof ProgramError && cause.message === "PROGRAM_CHANGED") setConflict(true);
      setError(cause instanceof ProgramError ? apiMessage(cause.message) : ary.card.offline);
    } finally {
      setBusy(false);
      confirm.current?.close();
    }
  }

  function review(event: FormEvent) {
    event.preventDefault();
    if (active) return void save(false);
    if (!fields.success || !merchantName.safeParse(values.merchantName).success) return setError(t.invalid);
    setError("");
    confirm.current?.showModal();
  }

  return <>
    <div className="shop-heading">
      <div className="shop-name">
        <h1><bdi dir="auto">{published.merchantName}</bdi></h1>
        <span className={active ? "badge live" : "badge"}>{active ? t.active : t.draft}</span>
      </div>
      {active && <Link className="btn primary scan-link" href={"/app/" + merchant.id + "/scan"}>
        <ScanLine aria-hidden />{ary.scan.title}
      </Link>}
    </div>
    {active && children}
    {!owner && !active ? <p>{t.waiting}</p> :
      <div className="studio">
        <div className="studio-tools">
          {owner ? <form id="designer" className="sheet settings" onSubmit={review} noValidate>
            <div className="studio-title">
              <h2>{active ? t.edit : t.setup}</h2>
              {dirty && <small className="unsaved">{t.dirty}</small>}
              <a className="mobile-preview flat" href="#preview"><Eye size={17} aria-hidden />{t.previewTitle}</a>
            </div>
            <fieldset disabled={busy}>
              <legend><span>1</span>{t.activity}</legend>
              <div className="models">
                {sectors.map(sector => <button type="button" key={sector} aria-pressed={values.sector === sector}
                  onClick={() => selectModel(sector)}>
                  <span style={{ backgroundColor: catalog[sector][0] }}><Stamp icon={catalog[sector][1]} /></span>
                  {t.sectors[sector]}
                </button>)}
              </div>
            </fieldset>
            <fieldset disabled={busy}>
              <legend><span>2</span>{t.identity}</legend>
              <div className="logo-tools">
                {logo && <Image alt="" className="shop-logo" width={56} height={56} src={logo} unoptimized />}
                <input ref={file} type="file" id="logo" accept="image/png,image/jpeg,image/webp" hidden
                  onChange={e => { void importLogo(e.target.files?.[0]); e.target.value = ""; }} />
                <button className="flat" type="button" onClick={() => file.current?.click()}>
                  <ImagePlus size={20} aria-hidden />{logo ? t.replace : t.logo}
                </button>
                {logo && <button className="flat" type="button" onClick={() => change({ logoId: null })}>
                  <Trash2 size={17} aria-hidden />{t.remove}</button>}
              </div>
              <small>{t.publicLogo}</small>
              {logoError && <p role="alert">{ary.errors.INVALID_LOGO}</p>}
              <label htmlFor="shop-name">{t.name}</label>
              <input id="shop-name" dir="auto" maxLength={80} value={values.merchantName}
                onChange={e => change({ merchantName: e.target.value })} />
              <small>{t.official}</small>
              <label htmlFor="title">{t.title}</label>
              <input id="title" dir="auto" maxLength={60} value={values.title} onChange={e => change({ title: e.target.value })} />
              <fieldset className="color-options">
                <legend>{t.color}</legend>
                {palette.map((hex, i) => <button type="button" key={hex} aria-label={t.colors[i]}
                  aria-pressed={hex === values.color.toUpperCase()} style={{ backgroundColor: hex }} onClick={() => change({ color: hex })}>
                  {hex === values.color.toUpperCase() && <Check size={19} aria-hidden />}
                </button>)}
                <label className="custom-color" aria-label={t.custom}>
                  <Palette size={20} aria-hidden />
                  <input type="color" aria-label={t.custom} value={preview.color} onChange={e => change({ color: e.target.value.toUpperCase() })} />
                </label>
                <input id="hex" dir="ltr" aria-label={t.hex} value={values.color} maxLength={7} spellCheck={false}
                  onChange={e => change({ color: e.target.value.toUpperCase() })} />
              </fieldset>
              <fieldset>
                <legend>{t.icon}</legend>
                <div className="stamp-options">{icons.map(icon => <button type="button" key={icon}
                  aria-label={t.stamps[icon]} title={t.stamps[icon]} aria-pressed={values.icon === icon}
                  onClick={() => change({ icon })}><Stamp icon={icon} /></button>)}</div>
              </fieldset>
            </fieldset>
            <fieldset disabled={busy || active}>
              <legend><span>3</span>{t.terms}</legend>
              <small>{t.visit}</small>
              <label htmlFor="threshold">{t.threshold}</label>
              <div className="count-input">
                <input id="threshold" type="number" inputMode="numeric" dir="ltr" min={2} max={100} step={1}
                  value={values.threshold} onChange={e => change({ threshold: e.target.value })} />
                <small>{active ? <LockKeyhole size={17} aria-hidden /> : t.thresholdHint}</small>
              </div>
              <label htmlFor="reward">{t.reward}</label>
              <input id="reward" dir="auto" maxLength={80} placeholder={t.example}
                value={values.rewardLabel} onChange={e => change({ rewardLabel: e.target.value })} />
            </fieldset>
            {active && <small className="fixed"><LockKeyhole size={16} aria-hidden />{t.locked}</small>}
            <div className="edit-links">
              <button type="button" className="flat" disabled={busy} onClick={() => reset.current?.showModal()}>
                <RotateCcw size={16} aria-hidden />{t.reset}</button>
              {dirty && <button type="button" className="flat" disabled={busy} onClick={() => restore(published)}>{t.cancel}</button>}
            </div>
            {error && <p role="alert">{error}</p>}
            {conflict && <button type="button" disabled={busy} className="btn outline" onClick={reload}>{t.reload}</button>}
            {saved && <p className="success" role="status">{t.saved}</p>}
            <div className="actions">
              <button className="btn primary" disabled={busy || conflict}>{busy ? ary.loading : active ? t.save : t.review}
                <ArrowLeft size={20} aria-hidden /></button>
              {!active && <button type="button" className="flat" disabled={busy || conflict} onClick={() => save(false)}>
                <Save size={17} aria-hidden />{t.draftSave}</button>}
            </div>
            {active && <small className="sync-state">{t.sync[published.sync]}</small>}
          </form> : <a href={joinUrl} className="btn primary">{t.joinPage}</a>}
          {owner && <ProfileEditor previous={profileBase} profile={profile} revision={published.revision}
            url={"/api/merchants/"+merchant.id+"/profile"} onChange={setProfile} onSave={(next,revision) => {
              setProfileBase(next); setProfile(next); setPublished(current => ({...current,profile:next,revision}));
            }} />}
          {active && owner && <Poster offer={presentation(published)} name={published.merchantName} url={joinUrl} />}
        </div>
        <ProgramPreview profile={publicValues(shopProfileInput.safeParse(profile).data ?? {})} fields={preview} logo={logo} owner={owner} />
      </div>}
    {!active && children}
    <dialog ref={choice} className="sheet" aria-labelledby="model-title">
      <h2 id="model-title">{t.model}</h2>
      <p>{ary.card.rule(points(catalog[model][2]))} <strong>{t.suggestions[model]}</strong></p>
      <button className="btn primary" onClick={() => { applyModel(model, false); choice.current?.close(); }}>{t.keepRules}</button>
      <button className="btn outline" onClick={() => { applyModel(model, true); choice.current?.close(); }}>{t.useRules}</button>
      <button className="flat" onClick={() => choice.current?.close()}>{ary.back}</button>
    </dialog>
    <dialog ref={reset} className="sheet" aria-labelledby="reset-title">
      <h2 id="reset-title">{t.resetQuestion}</h2>
      <p>{t.resetHelp}</p>
      <button className="btn primary" onClick={() => { change(defaults); reset.current?.close(); }}>{t.reset}</button>
      <button className="flat" onClick={() => reset.current?.close()}>{ary.back}</button>
    </dialog>
    <dialog ref={confirm} className="sheet confirm" aria-labelledby="confirm-title">
      <h2 id="confirm-title">{t.confirm}</h2>
      <p><bdi dir="auto">{preview.merchantName}</bdi> · <bdi dir="auto">{preview.title}</bdi></p>
      <p>{ary.card.rule(points(preview.threshold))} <strong><bdi dir="auto">{preview.rewardLabel}</bdi></strong></p>
      <p className="fixed"><LockKeyhole size={19} aria-hidden />{t.fixed}</p>
      <button className="btn primary" disabled={busy} onClick={() => save(true)}>{busy ? ary.loading : t.activate}</button>
      <button className="flat" disabled={busy} onClick={() => confirm.current?.close()}>{ary.back}</button>
    </dialog>
  </>;
}
