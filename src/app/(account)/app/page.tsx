import { ArrowLeft, Store } from "lucide-react";
import Link from "next/link";
import { site } from "@/i18n/site";
import { MerchantForm } from "@/components/merchant-form";
import { ary } from "@/i18n/ary";
import { merchantId } from "@/modules/merchants/input";
import { listMerchants } from "@/modules/merchants/service";
import { pageActor } from "@/server/auth";
import { db } from "@/server/db";
import { runtimeSettings } from "@/server/env";
import { AccountId } from "@/components/account-id";

export default async function Merchants({ searchParams }: PageProps<"/app">) {
  const actor = await pageActor();
  const cursor = merchantId.safeParse((await searchParams).after);
  const { merchants, next, canCreate, atLimit } = await listMerchants(db(), actor, cursor.data, true);
  return <main className="panel">
    <h1>{ary.merchants}</h1>
    <p>{merchants.length ? ary.choose : ary.empty}</p>
    {merchants.map((m) => <Link prefetch={false} className="merchant" href={`/app/${m.id}`} key={m.id}>
      <span className="icon"><Store aria-hidden /></span>
      <div><bdi dir="auto">{m.name}</bdi><small>{ary.roles[m.role]}</small></div>
      <ArrowLeft aria-hidden />
    </Link>)}
    {next && <Link href={`/app?after=${next}`}>{ary.more}</Link>}
    {cursor.success && <Link href="/app">{ary.back}</Link>}
    {atLimit && <p>{ary.errors.QUOTA_REACHED}</p>}
    {canCreate ? <MerchantForm /> : !merchants.length && <p>{ary.pilotInfo} <a href="/contact">{site.activate}</a></p>}
    {new URL(runtimeSettings().DATABASE_URL).hostname === "127.0.0.1" && <AccountId id={actor} />}
  </main>;
}
