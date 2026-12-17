import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { ary } from "@/i18n/ary";
import { TeamManager } from "@/components/team-manager";
import { AccessError } from "@/modules/merchants/errors";
import { merchantId } from "@/modules/merchants/input";
import { readMerchant } from "@/modules/merchants/service";
import { readTeam } from "@/modules/merchants/team";
import { db } from "@/server/db";
import { pageActor } from "@/server/auth";
import { runtimeSettings } from "@/server/env";
import "../management.css";

export default async function TeamPage({ params, searchParams }: PageProps<"/app/[merchantId]/team">) {
  const actor = await pageActor();
  const id = merchantId.safeParse((await params).merchantId);
  if (!id.success) notFound();
  const shop = await readMerchant(db(), actor, id.data, "OWNER").catch((error: unknown) => {
    if (error instanceof AccessError) notFound();
    throw error;
  });
  const query = await searchParams;
  const staff = merchantId.optional().safeParse(query.staff);
  const links = merchantId.optional().safeParse(query.links);
  if (!staff.success || !links.success) notFound();
  const team = await readTeam(db(), actor, shop.id, staff.data, links.data);
  return <main className="workspace frame team-page">
    <Link className="back" href={"/app/" + shop.id}><ArrowRight aria-hidden /><bdi dir="auto">{shop.name}</bdi></Link>
    <h1>{ary.team.title}</h1>
    <TeamManager shop={shop.id} team={team} timezone={shop.timezone} origin={runtimeSettings().APP_ORIGIN}
      paged={!!staff.data || !!links.data} />
  </main>;
}
