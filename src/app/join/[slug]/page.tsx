import { notFound } from "next/navigation";
import { Header } from "@/components/header";
import { Join } from "@/components/join";
import { offer } from "@/modules/cards/service";
import { slugSchema } from "@/server/card-session";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function JoinPage({ params }: PageProps<"/join/[slug]">) {
  const slug = slugSchema.safeParse((await params).slug);
  if (!slug.success) notFound();
  const active = await offer(db(), slug.data);
  if (!active) notFound();
  return <><Header /><Join offer={active} slug={slug.data} /></>;
}
