import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account-form";

export default async function SignIn() {
  if ((await auth()).userId) redirect("/app");
  return <AccountForm mode="sign-in" />;
}
