import Link from "next/link";
import "@fontsource/tajawal/arabic-400.css";
import { ArrowDownLeft, ArrowLeft, CheckCheck, Coffee, Plus, Sandwich, ScanLine, Scissors, Smartphone } from "lucide-react";
import { Demo } from "@/components/demo";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { PilotNotice } from "@/components/legal-links";
import { ary } from "@/i18n/ary";
import { site } from "@/i18n/site";
import { publicMetadata } from "@/site-metadata";
import { demoLimits } from "@/modules/demo/config";

export const metadata = publicMetadata("/", ary.title, ary.description);

const steps = [ScanLine, Smartphone, CheckCheck];
const examples = [Coffee, Scissors, Sandwich];

export default function Home() {
  return <>
    <SiteHeader />
    <main className="landing">
      <div className="dark">
        <section className="frame hero">
          <div className="pitch">
            <h1>{site.headline[0]} <br /><span>{site.headline[1]}
              <svg viewBox="0 0 320 22" aria-hidden><path fill="currentColor" d="M4 15Q119 -10 309 9Q332 15 306 17Q141 9 13 21Q-5 22 4 15Z" /></svg>
            </span></h1>
            <p>{site.promise}</p>
            <div className="hero-actions">
              <a href="#demo" className="btn saffron">{site.try}<ArrowDownLeft aria-hidden /></a>
              <a href="#how">{site.how}</a>
            </div>
            <small>{site.demo.hint}</small>
          </div>
          <Demo apple={!!demoLimits(process.env,true)} wallet={!!demoLimits(process.env)} />
        </section>
      </div>
      <section className="frame journey" id="how">
        <h2>{site.how}</h2>
        <ol>{site.steps.map(([title, text], i) => {
          const Icon = steps[i]!;
          return <li key={title}>
            <div className="step-icon"><Icon size={36} strokeWidth={2} aria-hidden /><bdi>{i + 1}</bdi></div>
            <div><h3>{title}</h3><p>{text}</p></div>
          </li>;
        })}</ol>
      </section>
      <section className="frame examples">
        <div><h2>{site.benefits}</h2><p>{site.examples}</p></div>
        <ul>{site.useCases.map(([title, text], i) => {
          const Icon = examples[i]!;
          return <li key={title}><Icon size={30} aria-hidden /><div><h3>{title}</h3><p>{text}</p></div></li>;
        })}</ul>
      </section>
      <section className="frame faq" id="faq">
        <h2>{site.faq}</h2>
        <div>{site.questions.map(([question, answer]) =>
          <details key={question}>
            <summary>{question}<Plus size={23} aria-hidden /></summary>
            <p>{answer}</p>
          </details>)}</div>
      </section>
      <section className="closing">
        <h2>{site.signature}</h2>
        <PilotNotice />
        <Link href="/sign-up" className="btn primary" prefetch={false}>{ary.signUp}<ArrowLeft aria-hidden /></Link>
      </section>
    </main>
    <SiteFooter />
  </>;
}
