import { notFound } from "next/navigation";
import { z } from "zod";
import { Header } from "@/components/header";
import { CardView } from "@/components/card-view";
import { runtimeSettings } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function CardPage({ params }: PageProps<"/card/[id]">) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  return <><Header /><CardView key={id.data} id={id.data}
    walletEnabled={runtimeSettings().GOOGLE_WALLET_ENABLED === "true"} /></>;
}
