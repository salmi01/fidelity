import Link from "next/link";
import { Header } from "@/components/header";
import { ary } from "@/i18n/ary";

export default function NotFound() {
  return <><Header /><main className="panel narrow">
    <h1>{ary.notFound}</h1>
    <Link className="btn primary" href="/">{ary.home}</Link>
  </main></>;
}
