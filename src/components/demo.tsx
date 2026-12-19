"use client";

import { Coffee, Gift, Pencil, Plus, QrCode, RotateCcw } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { site } from "@/i18n/site";
import { Brand } from "./brand";

const t = site.demo;
const subscribe = () => () => {};

export function Demo() {
  const interactive = useSyncExternalStore(subscribe, () => true, () => false);
  const [name, setName] = useState("");
  const [points, setPoints] = useState(7);
  const displayName = name.trim() || t.example;
  const won = points === 10;
  const Action = won ? RotateCcw : Plus;

  return <div className="showcase">
    <div className="device">
      <div className="device-top"><Brand /></div>
      <div className="sample">
        <Coffee size={40} strokeWidth={2.3} aria-hidden />
        <bdi dir="auto" className={displayName.length > 18 ? "long-name" : undefined}>{displayName}</bdi>
        <div aria-live="polite" aria-atomic="true">
          <strong dir="ltr">{points} / 10</strong>
          <span><Gift size={18} aria-hidden />{won ? t.win : t.gift}</span>
        </div>
        <div role="progressbar" aria-label={t.score} aria-valuenow={points} aria-valuemin={0} aria-valuemax={10}>
          <div style={{ width: points * 10 + "%" }} />
        </div>
      </div>
      <div className="sample-note"><QrCode size={46} strokeWidth={1.7} aria-hidden />{t.label}</div>
      <label htmlFor="demo">{t.shop}<Pencil size={15} aria-hidden /></label>
      <input id="demo" readOnly={!interactive} autoComplete="off" dir="auto" maxLength={36} spellCheck={false}
        placeholder={t.example} value={name} onChange={event => setName(event.target.value)} />
      <button type="button" disabled={!interactive} className="btn saffron" onClick={() => setPoints(won ? 7 : points + 1)}>
        {interactive ? <><Action aria-hidden size={21} />{won ? t.reset : t.add}</> : t.offline}
      </button>
    </div>
    <span className="coin" dir="ltr" aria-hidden>{won ? <Gift /> : "+1"}</span>
    <svg aria-hidden className="rays" viewBox="0 0 120 125" fill="none">
      <path d="M19 64Q5 38 8 4M44 71Q57 39 81 28M57 96Q90 81 115 89" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
    </svg>
    <svg aria-hidden className="orbit" viewBox="0 0 220 132" fill="none">
      <path d="M1 112C141 147 195 17 122 24S114 186 213 7" stroke="currentColor" strokeWidth="4" strokeDasharray="9 12" strokeLinecap="round" />
      <path d="M183 11L214 5L215 38" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>;
}
