import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { ary } from "@/i18n/ary";
import { contents, serviceAudience, type privacy, type terms } from "@/i18n/information";
import { site } from "@/i18n/site";
import { SiteFooter, SiteHeader } from "./site-shell";

export function Information({ title, children }: { title: string; children: ReactNode }) {
  return <>
    <SiteHeader />
    <main className="frame information">
      <Link prefetch={false} href="/" className="back"><ArrowRight size={19} aria-hidden />{ary.home}</Link>
      <h1>{title}</h1>
      {children}
    </main>
    <SiteFooter />
  </>;
}

export function Policy({ text }: { text: typeof privacy | typeof terms }) {
  return <Information title={text.title}>
    <p><bdi dir="ltr">Cliyan</bdi> — {serviceAudience}</p>
    <p>{text.description}</p>
    <a className="address" href={"mailto:" + site.email}><bdi dir="ltr">{site.email}</bdi></a>
    <nav aria-label={contents}>
      <h2>{contents}</h2>
      {text.sections.map(([title], i) => <a key={title} href={"#part-" + i}>{title}</a>)}
    </nav>
    {text.sections.map(([title, ...body], i) =>
      <section id={"part-" + i} key={title}>
        <h2>{title}</h2>
        {body.map(p => <p key={p}>{p}</p>)}
      </section>)}
    <a href="/contact" className="btn primary">{site.contact}</a>
  </Information>;
}
