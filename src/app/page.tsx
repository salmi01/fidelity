import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Gift, LogIn, Smartphone, Wallet } from "lucide-react";
import { Header } from "@/components/header";
import { ary } from "@/i18n/ary";

const icons = [Wallet, Smartphone, Gift];

export default function Home() {
  return <>
    <Header>
      <Link href="/sign-in" className="btn outline">{ary.signIn}<LogIn aria-hidden size={19} /></Link>
    </Header>
    <main className="frame home">
      <section className="hero">
        <div className="intro">
          <h1>{ary.hero[0]} <br /><span>{ary.hero[1]}
            <svg viewBox="0 0 270 25" aria-hidden="true">
              <path d="M6 20Q96 -5 262 14Q127 8 76 22" fill="none" stroke="#ffba32" strokeWidth="8" strokeLinecap="round" />
            </svg>
          </span></h1>
          <p>{ary.intro}</p>
          <Link href="/sign-up" className="btn primary start">{ary.signUp}<ArrowLeft aria-hidden /></Link>
        </div>
        <Image className="shop" src="/shop.svg" width={620} height={525} alt="" preload />
      </section>
      <ul className="benefits">
        {ary.advantages.map(([title, detail], index) => {
          const Icon = icons[index]!;
          return <li key={title}><span className="icon"><Icon size={26} aria-hidden /></span>
            <div><strong>{title}</strong><p>{detail}</p></div></li>;
        })}
      </ul>
    </main>
  </>;
}
