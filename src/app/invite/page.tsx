import { Invitation } from "@/components/invitation";
import { Header } from "@/components/header";
import { ary } from "@/i18n/ary";

export default function InvitePage() {
  return <>
    <Header />
    <main className="panel narrow">
      <h1>{ary.team.join}</h1>
      <Invitation />
    </main>
  </>;
}
