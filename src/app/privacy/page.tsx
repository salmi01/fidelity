import { Policy } from "@/components/information";
import { ary } from "@/i18n/ary";
import { privacy } from "@/i18n/information";
import { publicMetadata } from "@/site-metadata";

export const metadata = publicMetadata("/privacy", privacy.title + " | " + ary.brand, privacy.description);

export default function Page() {
  return <Policy text={privacy} />;
}
