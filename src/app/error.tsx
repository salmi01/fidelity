"use client";
import { ary } from "@/i18n/ary";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="panel narrow">
    <h1>{ary.errors.UNEXPECTED}</h1>
    <button type="button" className="btn primary" onClick={reset}>{ary.retry}</button>
  </main>;
}
