import { useState } from "react";
import { apiMessage, ary } from "@/i18n/ary";
import { profileKeys, profileLabels, shopProfileInput, type ShopProfile } from "@/modules/merchants/profile";

type Props = { previous: ShopProfile; profile: ShopProfile; revision: number; url: string;
  onChange: (profile: ShopProfile) => void; onSave: (profile: ShopProfile, revision: number) => void };

export function ProfileEditor({previous, profile, revision, url, onChange, onSave}: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function save() {
    const parsed = shopProfileInput.safeParse(profile);
    if (!parsed.success) {
      const key = parsed.error.issues[0]?.path[0] as keyof ShopProfile;
      setStatus("راجع هاد الخانة • " + profileLabels[key]);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(url, {method:"PATCH", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({previous, profile:parsed.data, revision})});
      const result = await response.json();
      if (response.ok) { onSave(result.profile, result.revision); setStatus(ary.program.saved); }
      else setStatus(apiMessage(result.code));
    } catch { setStatus(ary.card.offline); }
    finally { setBusy(false); }
  }
  return <details className="sheet settings shop-profile"><summary>معلومات المحل</summary>
    <p>عمّر اللي بغيتي وعلّم على المعلومات اللي بغيتي تبان فالكارط.</p>
    <fieldset disabled={busy}>{profileKeys.map(key => {
      const entry = profile[key];
      return <div key={key}>
        <label htmlFor={"shop-"+key}>{profileLabels[key]}</label>
        <input id={"shop-"+key} dir="auto" value={entry?.value ?? ""} maxLength={512}
          placeholder={key === "phone" || key === "whatsapp" ? "06…" : ["website","maps","instagram"].includes(key) ? "https://…" : undefined}
          onChange={event => { const next = {...profile}; const value = event.target.value;
            if (value) next[key] = {value,visible:entry?.visible ?? false};
            else delete next[key]; onChange(next); setStatus(""); }} />
        <label className="share-field"><input type="checkbox" disabled={!entry} checked={!!entry?.visible}
          onChange={event => { if (entry) onChange({...profile,[key]:{...entry, visible:event.target.checked}}); }} />
          بيّن {profileLabels[key]} فالكارط</label>
      </div>;
    })}</fieldset>
    <button type="button" className="btn primary" disabled={busy} onClick={save}>{ary.program.save}</button>
    {status && <p role="status">{status}</p>}
    {status === apiMessage("PROGRAM_CHANGED") && <button className="flat" type="button"
      onClick={() => window.location.reload()}>{ary.program.reload}</button>}
  </details>;
}
