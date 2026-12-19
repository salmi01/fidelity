import { ArrowUpLeft, Mail } from "lucide-react";
import { Information } from "@/components/information";
import { ary } from "@/i18n/ary";
import { contact } from "@/i18n/information";
import { site } from "@/i18n/site";
import { publicMetadata } from "@/site-metadata";

export const metadata = publicMetadata("/contact", site.contact + " | " + ary.brand, contact.description);

export default function Contact() {
  const mail = "mailto:" + site.email;
  return <Information title={site.contact}>
    <p>{contact.choose}</p>
    <a href={mail} className="address"><Mail aria-hidden /><bdi dir="ltr">{site.email}</bdi></a>
    <div className="subjects">
      {contact.subjects.map(([label, subject]) =>
        <a key={label} className="btn" href={mail + "?subject=" + encodeURIComponent(subject)}>
          {label}<ArrowUpLeft size={20} aria-hidden />
        </a>)}
    </div>
    <p className="warning">{contact.note}</p>
    <p>{contact.pending}</p>
  </Information>;
}
