import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ary } from "@/i18n/ary";
import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { readMerchant } from "@/modules/merchants/service";
import { pageActor } from "@/server/auth";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { readProgram } from "@/modules/programs/service";
import { ProgramEditor } from "@/components/program-editor";
import { Dashboard } from "@/components/dashboard";
import { activity, report } from "@/modules/merchants/report";
import "./management.css";

export default async function Merchant({ params }: PageProps<"/app/[merchantId]">) {
  const actor = await pageActor();
  const id = merchantId.safeParse((await params).merchantId);
  if (!id.success) notFound();
  const merchant = await readMerchant(db(), actor, id.data, undefined, true).catch((error: unknown) => {
    if (error instanceof AccessError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  const [rights] = await db().$queryRaw<{ok:boolean}[]>`SELECT public.shop_writable(${id.data}::uuid) AS ok`;
  const summary = merchant.role === "OWNER" ? await report(db(), actor, merchant.id) : null;
  const log = summary && await activity(db(), actor, merchant.id, { day: summary.day });
  if (!rights?.ok) return <main className="workspace frame">
    <Link href="/app">{ary.merchants}</Link><h1>{merchant.name}</h1>
    <p className="warning">{ary.errors.SHOP_RESTRICTED} <Link href="/contact">تواصل معانا</Link></p>
    {summary && log && <Dashboard readOnly shop={merchant.id} initial={summary} log={log} />}
  </main>;
  const program = await readProgram(db(), actor, id.data);
  return <main className="workspace frame">
    <Link className="back" href="/app"><ArrowRight size={20} aria-hidden />{ary.merchants}</Link>
    <ProgramEditor merchant={merchant} program={program} origin={runtimeSettings().APP_ORIGIN}>
      {summary && log && <Dashboard key={merchant.id} shop={merchant.id} initial={summary} log={log} />}
    </ProgramEditor>
    <details className="sheet details">
      <summary>{ary.program.details}</summary>
      <dl>
        <div><dt>{ary.role}</dt><dd>{ary.roles[merchant.role]}</dd></div>
        <div><dt>{ary.slug}</dt><dd><bdi dir="ltr">{merchant.slug}</bdi></dd></div>
        <div><dt>{ary.timezone}</dt><dd><bdi dir="ltr">{merchant.timezone}</bdi></dd></div>
      </dl>
    </details>
  </main>;
}
