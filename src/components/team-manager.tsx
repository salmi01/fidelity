"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import { ary } from "@/i18n/ary";
import { dateFormatter } from "@/i18n/format";
import type { Team } from "@/modules/merchants/team";
import { requestData, errorText } from "./management-api";

const t = ary.team;
type Props = { shop: string; team: Team; timezone: string; origin: string; paged: boolean };
type Target = { kind: "staff" | "invitations"; id: string; label: string };

export function TeamManager({ shop, team, timezone, origin, paged }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [link, setLink] = useState<{ id: string; token: string }>();
  const [target, setTarget] = useState<Target>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const base = "/api/merchants/" + shop;
  const page = "/app/" + shop + "/team";
  const formatDate = dateFormatter(timezone, "minute");
  const url = link ? origin + "/invite#token=" + link.token : "";

  function confirm(choice: Target) {
    setTarget(choice);
    setError("");
    dialog.current?.showModal();
  }

  async function mutate(choice?: Target) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      if (choice) {
        await requestData(base + "/" + choice.kind + "/" + choice.id + "/revoke", {});
        if (link?.id === choice.id) setLink(undefined);
        setNotice(choice.kind === "staff" ? t.done : t.cancelled);
        dialog.current?.close();
      } else {
        setLink(await requestData<{ id: string; token: string }>(base + "/invitations", {}));
      }
      router.refresh();
    } catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNotice(ary.card.copied); }
    catch { setNotice(ary.card.manualCopy); }
  }

  return <section className="sheet management">
    <p>{t.intro}</p>
    <button className="btn primary" disabled={busy} onClick={() => mutate()}><UserPlus aria-hidden />{t.create}</button>
    <small>{t.hint}</small>
    {link && <div className="manage-link">
      <label htmlFor="invitation">{t.link} · <bdi dir="ltr">{link.id.slice(0,8)}</bdi></label>
      <input id="invitation" dir="ltr" readOnly value={url} onFocus={event => event.target.select()} />
      <small className="warning">{t.private}</small>
      {origin.startsWith("http://") && <small>{t.local}</small>}
      <button className="btn outline" onClick={copy}>{ary.card.copy}</button>
    </div>}
    {error && !target && <p role="alert">{error}</p>}
    {notice && <p role="status" className={notice === ary.card.manualCopy ? "warning" : undefined}>{notice}</p>}
    <h2>{t.staff}</h2>
    {!team.staff.length && <p>{t.none}</p>}
    {team.staff.map(member => <div key={member.id} className="manage-row">
      <bdi dir="ltr">{member.clerkUserId}</bdi>
      <button className="danger" disabled={busy} onClick={() => confirm({
        kind: "staff", id: member.id, label: member.clerkUserId,
      })}>{t.remove}</button>
    </div>)}
    {team.staffAfter && <Link href={page + "?staff=" + team.staffAfter}>{t.more}</Link>}
    <h2>{t.pending}</h2>
    {!team.links.length && <p>{t.empty}</p>}
    {team.links.map(item => <div key={item.id} className="manage-row">
      <div><bdi dir="ltr">{item.id.slice(0,8)}</bdi>
        <small className="row-meta">{t.until} <time dir="ltr" dateTime={item.expiresAt}>{formatDate(new Date(item.expiresAt))}</time></small>
      </div>
      <button className="danger" disabled={busy} onClick={() => confirm({
        kind: "invitations", id: item.id, label: item.id.slice(0,8),
      })}>{t.cancel}</button>
    </div>)}
    {team.inviteAfter && <Link href={page + "?links=" + team.inviteAfter}>{t.more}</Link>}
    {paged && <Link href={page}>{t.first}</Link>}
    <dialog className="sheet" aria-label={t.title} ref={dialog} onCancel={e => { if (busy) e.preventDefault(); }}
      onClose={() => { setTarget(undefined); setError(""); }}>
      {target && <>
        <strong className="warning">{target.kind === "staff" ? t.confirmRemove : t.confirmCancel}</strong>
        <bdi dir="ltr">{target.label}</bdi>
        {error && <p role="alert">{error}</p>}
        <button className="btn stop-access" disabled={busy} onClick={() => mutate(target)}>
          {target.kind === "staff" ? t.remove : t.cancel}
        </button>
        <button className="btn" disabled={busy} onClick={() => dialog.current?.close()}>{ary.back}</button>
      </>}
    </dialog>
  </section>;
}
