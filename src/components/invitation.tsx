"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ary } from "@/i18n/ary";
import { ManagementError, requestData, errorText } from "./management-api";

const t = ary.team;
const storage = "dima:staff-invitation";
type Preview = { name: string; merchantId: string };

function readToken() {
  let value: string | null;
  const fragment = location.hash;
  if (fragment) history.replaceState(history.state, "", "/invite");
  if (fragment) {
    sessionStorage.removeItem(storage);
    value = new URLSearchParams(fragment.slice(1)).get("token");
    if (value && /^[\w-]{43}$/.test(value)) sessionStorage.setItem(storage, value);
    else return null;
  } else value = sessionStorage.getItem(storage);
  return value;
}

export function Invitation() {
  const [info, setInfo] = useState<Preview & { token: string }>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const token = readToken();
      if (!token) { if (!cancelled) setError(t.missing); return; }
      const preview = await requestData<Preview>("/api/invitations/preview", { token });
      if (!cancelled) { setInfo({ ...preview, token }); setReady(true); }
    }
    void load().catch(cause => {
      if (cancelled) return;
      if (cause instanceof ManagementError && cause.code === "UNAUTHENTICATED") setReady(true);
      else setError(errorText(cause));
    });
    return () => { cancelled = true; };
  }, []);

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const result = await requestData<Preview>("/api/invitations/accept", { token: info?.token });
      sessionStorage.removeItem(storage);
      window.location.replace("/app/" + result.merchantId);
    } catch (cause) { setError(errorText(cause)); setBusy(false); }
  }

  return <>
    {error && <p role="alert">{error}</p>}
    {!ready && !error && <p>{ary.loading}</p>}
    {ready && !info && <>
      <p>{t.login}</p>
      <Link prefetch={false} className="btn primary" href="/sign-in?invite=1">{ary.signIn}</Link>
      <Link prefetch={false} className="btn outline" href="/sign-up?invite=1">{ary.signUp}</Link>
    </>}
    {info && <>
      <strong><bdi dir="auto">{info.name}</bdi></strong>
      <p>{t.invite}</p>
      <button className="btn primary" disabled={busy} onClick={accept}>{busy ? ary.loading : t.accept}</button>
    </>}
    <a className="btn" href={info ? "/app" : "/"} onClick={() => sessionStorage.removeItem(storage)}>{ary.back}</a>
  </>;
}
