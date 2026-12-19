import { Brand } from "@/components/brand";
import { ary } from "@/i18n/ary";

export default function AccountLoading() {
  return <p className="loading" role="status"><Brand variant="compact" />{ary.loading}</p>;
}
