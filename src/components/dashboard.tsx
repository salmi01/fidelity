"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CirclePlus, CreditCard, Gift, RefreshCw, Users } from "lucide-react";
import { ary } from "@/i18n/ary";
import { locale, number } from "@/i18n/format";
import type { Activity, Report } from "@/modules/merchants/report";
import { requestData, errorText } from "./management-api";

const t = ary.dashboard;
const metrics = [["cards", CreditCard], ["visits", CirclePlus], ["rewards", Gift]] as const;
type Target = { id: string; suffix: string };
type Props = { readOnly?:boolean; shop: string; initial: Report; log: Activity };

export function Dashboard({ readOnly=false, shop, initial, log }: Props) {
  const [report, setReport] = useState(initial);
  const [activity, setActivity] = useState(log);
  const [issued, setIssued] = useState(false);
  const [target, setTarget] = useState<Target>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const base = "/api/merchants/" + shop;
  const time = new Intl.DateTimeFormat(locale, { timeZone: report.timezone, timeStyle: "medium" });

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    setError("");
    try { await action(); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  function update(day: string) {
    void run(async () => {
      const summary = await requestData<Report>(base + "/summary" + (day ? "?day=" + day : ""));
      const rows = await requestData<Activity>(base + "/operations?day=" + summary.day);
      setReport(summary);
      setActivity(rows);
    });
  }

  function more() {
    void run(async () => {
      if (issued) {
        const next = await requestData<Report>(base + "/summary?day=" + report.day + "&after=" + report.issued.after);
        setReport({ ...next, issued: { ...next.issued, items: [...report.issued.items, ...next.issued.items] } });
      } else {
        const next = await requestData<Activity>(base + "/operations?day=" + report.day + "&after=" + activity.after);
        setActivity({ ...next, items: [...activity.items, ...next.items] });
      }
    });
  }

  function block(card: Target, reason: string) {
    void run(async () => {
      await requestData(base + "/cards/" + card.id + "/block", { reason });
      setReport({ ...report, issued: { ...report.issued, items: report.issued.items.map(row =>
        row.id === card.id ? { ...row, blocked: true } : row) } });
      setActivity({ ...activity, items: activity.items.map(row =>
        row.cardId === card.id ? { ...row, blocked: true } : row) });
      dialog.current?.close();
      setNotice(t.done);
    });
  }

  const list = issued ? {
    after: report.issued.after,
    items: report.issued.items.map(row => ({ ...row, cardId: row.id, kind: "ISSUED" as const })),
  } : activity;
  return <section className="management dashboard" aria-label={t.title}>
    <div className="manage-bar">
      <h2>{t.title}</h2>
      {!readOnly&&<Link className="btn team-link" href={"/app/" + shop + "/team"}><Users aria-hidden size={20} />{ary.team.title}</Link>}
    </div>
    <div className="manage-bar day-picker">
      <input type="date" dir="ltr" aria-label={t.day} min="1900-01-01" max={report.today} value={report.day}
        disabled={busy} onChange={event => {
          if (event.target.value && event.target.validity.valid) update(event.target.value);
        }} />
      <button disabled={busy} onClick={() => update("")}>{t.today}</button>
      <button disabled={busy} aria-label={t.update} onClick={() => update(report.day === report.today ? "" : report.day)}>
        <RefreshCw size={18} aria-hidden />
      </button>
    </div>
    <div className="metrics">{metrics.map(([key, Icon]) =>
      <div key={key}><Icon aria-hidden size={22} /><strong>{number.format(report[key])}</strong>{t[key]}</div>
    )}</div>
    <small>{t.hint}</small>
    <div className="report-toggle">
      <button aria-pressed={!issued} onClick={() => setIssued(false)} disabled={busy}>{t.history}</button>
      <button aria-pressed={issued} onClick={() => setIssued(true)} disabled={busy}>{t.issued}</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && !target && <p role="alert">{error}</p>}
    {busy && !target && <p aria-live="polite">{ary.loading}</p>}
    {!list.items.length && <p className="report-empty">{issued ? t.noCards : t.empty}</p>}
    {list.items.map(row => {
      const id = row.cardId;
      return <div className="manage-row" key={row.id}>
        <div>
          <strong>{row.kind === "ISSUED" ? ary.card.label : ary.scan.kinds[row.kind]}</strong>{" "}
          {row.kind !== "ISSUED" && <bdi dir="ltr">{row.delta > 0 ? "+" : ""}{row.delta}</bdi>}
          {row.kind !== "ISSUED" && row.corrected && <small> · {t.corrected}</small>}
          <small className="row-meta"><bdi dir="ltr">•••• {row.suffix}</bdi> · <bdi dir="ltr">{time.format(new Date(row.createdAt))}</bdi></small>
        </div>
        {row.blocked ? <small>{t.blocked}</small> : readOnly?null:
          <button className="danger" disabled={busy} onClick={() => {
            setError(""); setTarget({ id, suffix: row.suffix }); dialog.current?.showModal();
          }}>{t.block}</button>}
      </div>;
    })}
    {list.after && <button disabled={busy} onClick={more}>{ary.team.more}</button>}
    <dialog className="sheet" ref={dialog} aria-label={t.block} onCancel={e => { if (busy) e.preventDefault(); }}
      onClose={() => { setTarget(undefined); setError(""); }}>
      {target && <form noValidate onSubmit={e => {
        e.preventDefault();
        block(target, String(new FormData(e.currentTarget).get("reason")));
      }}>
        <h2>{t.block} <bdi dir="ltr">•••• {target.suffix}</bdi></h2>
        <p className="warning">{t.warning}</p>
        <label htmlFor="block-reason">{t.reason}</label>
        <input id="block-reason" name="reason" dir="auto" maxLength={200} autoComplete="off" />
        {error && <p role="alert">{error}</p>}
        <button className="btn stop-access" disabled={busy}>{t.confirm}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => dialog.current?.close()}>{ary.back}</button>
      </form>}
    </dialog>
  </section>;
}
