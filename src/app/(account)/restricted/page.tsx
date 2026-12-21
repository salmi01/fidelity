import { ary } from "@/i18n/ary";
import { SignOut } from "@/components/sign-out";

export default function Restricted() {
  return <main className="panel"><p>{ary.errors.ACCOUNT_SUSPENDED}</p><a href="/contact">الدعم</a><SignOut /></main>;
}
