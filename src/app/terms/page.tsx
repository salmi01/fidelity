import { Policy } from "@/components/information";
import { ary } from "@/i18n/ary";
import { terms } from "@/i18n/information";
import { publicMetadata } from "@/site-metadata";

export const metadata = publicMetadata("/terms", terms.title + " | " + ary.brand, terms.description);

export default function Page() {
  return <Policy text={terms} />;
}
