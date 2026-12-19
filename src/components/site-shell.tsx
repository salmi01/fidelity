import Link from "next/link";
import { ary } from "@/i18n/ary";
import { site } from "@/i18n/site";
import { Header } from "./header";
import { Brand } from "./brand";
import { LegalLinks } from "./legal-links";
import "@/app/site.css";

export function SiteHeader() {
  return <div className="dark site-top">
    <Header inverse>
      <nav>
        <Link prefetch={false} href="/#how">{site.how}</Link>
        <Link prefetch={false} href="/#faq">{site.faq}</Link>
      </nav>
      <Link prefetch={false} href="/sign-in" className="login">{ary.signIn}</Link>
      <Link prefetch={false} href="/sign-up" className="btn saffron">{ary.signUp}</Link>
    </Header>
  </div>;
}

export function SiteFooter() {
  return <footer className="dark site-footer">
    <div className="frame">
      <Link prefetch={false} href="/" className="brand" aria-label={ary.brand + " · " + ary.home}><Brand variant="dark" /></Link>
      <Link prefetch={false} href="/">{ary.home}</Link>
      <LegalLinks />
      <Link prefetch={false} href="/contact">{site.contact}</Link>
    </div>
  </footer>;
}
