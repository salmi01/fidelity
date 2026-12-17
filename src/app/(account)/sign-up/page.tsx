import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account-form";

export default async function SignUp({ searchParams }: PageProps<"/sign-up">) {
  const invite = (await searchParams).invite === "1";
  if ((await auth()).userId) redirect(invite ? "/invite" : "/app");
  return <AccountForm mode="sign-up" invite={invite} />;
}
