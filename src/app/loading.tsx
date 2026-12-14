import { ary } from "@/i18n/ary";

export default function Loading() {
  return <p className="loading" role="status">{ary.loading}</p>;
}
