import { site } from "@/i18n/site";

export function LegalLinks() {
  return <div className="legal">
    <a href="/privacy">{site.privacy}</a>
    <a href="/terms">{site.terms}</a>
  </div>;
}

export function PilotNotice() {
  return <p>{site.pilot} <a href="/contact">{site.activate}</a></p>;
}
