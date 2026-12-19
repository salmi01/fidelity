"use client";
import { Header } from "@/components/header";
import { ary } from "@/i18n/ary";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <><Header /><main className="panel narrow">
    <div role="alert"><h1>{ary.errors.UNEXPECTED}</h1></div>
    <button type="button" className="btn primary" onClick={reset}>{ary.retry}</button>
  </main></>;
}
