import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Checkout } from "@/components/checkout";
import { ary } from "@/i18n/ary";
import { readMerchant } from "@/modules/merchants/service";
import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { readProgram } from "@/modules/programs/service";
import { db } from "@/server/db";
import { pageActor } from "@/server/auth";
import "./scan.css";

export default async function Register({ params }: PageProps<"/app/[merchantId]/scan">) {
  const actor = await pageActor();
  const id = merchantId.safeParse((await params).merchantId);
  if (!id.success) notFound();
  const shop = await readMerchant(db(), actor, id.data, undefined, true).catch((error: unknown) => {
    if (error instanceof AccessError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  const [access]=await db().$queryRaw<{ok:boolean}[]>`SELECT public.shop_writable(${id.data}::uuid) AS ok`;
  if(!access?.ok) redirect("/app/"+shop.id);
  const program = await readProgram(db(), actor, shop.id);
  return <main className="panel checkout">
    <Link href={"/app/" + shop.id} className="back"><ArrowRight aria-hidden /><bdi dir="auto">{shop.name}</bdi></Link>
    <h1>{ary.scan.title}</h1>
    {program.status === "ACTIVE" ?
      <Checkout key={shop.id + actor} shop={shop.id} actor={actor} timezone={shop.timezone} /> :
      <p>{ary.program.waiting}</p>}
  </main>;
}
