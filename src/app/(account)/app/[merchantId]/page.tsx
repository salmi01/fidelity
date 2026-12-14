import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ary } from "@/i18n/ary";
import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { readMerchant } from "@/modules/merchants/service";
import { pageActor } from "@/server/auth";
import { db } from "@/server/db";

export default async function Merchant({ params }: PageProps<"/app/[merchantId]">) {
  const actor = await pageActor();
  const id = merchantId.safeParse((await params).merchantId);
  if (!id.success) notFound();
  const merchant = await readMerchant(db(), actor, id.data).catch((error: unknown) => {
    if (error instanceof AccessError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return <main className="panel">
    <Link className="back" href="/app"><ArrowRight size={20} aria-hidden />{ary.merchants}</Link>
    <h1><bdi dir="auto">{merchant.name}</bdi></h1>
    <dl>
      <div><dt>{ary.role}</dt><dd>{ary.roles[merchant.role]}</dd></div>
      <div><dt>{ary.slug}</dt><dd><bdi dir="ltr">{merchant.slug}</bdi></dd></div>
      <div><dt>{ary.timezone}</dt><dd><bdi dir="ltr">{merchant.timezone}</bdi></dd></div>
    </dl>
  </main>;
}
