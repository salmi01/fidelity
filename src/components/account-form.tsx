"use client";

import { useAuth, useSignIn, useSignUp } from "@clerk/nextjs";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { z } from "zod";
import { ary, clerkMessage } from "@/i18n/ary";
import { LegalLinks, PilotNotice } from "./legal-links";
import { Header } from "./header";

const providerError = z.object({
  code: z.string().optional(),
  errors: z.array(z.object({ code: z.string() })).optional(),
});

function check(result: { error: unknown }) {
  if (result.error) throw result.error;
}

export function AccountForm({ mode, invite = false }: { mode: "sign-in" | "sign-up"; invite?: boolean }) {
  const signup = mode === "sign-up";
  const { isLoaded } = useAuth();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function attempt(work: () => Promise<void>) {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await work();
    } catch (cause) {
      const info = providerError.safeParse(cause).data;
      setError(clerkMessage(info?.errors?.[0]?.code ?? info?.code));
    } finally {
      setBusy(false);
    }
  }

  async function sendCode() {
    check(signup ? await signUp.verifications.sendEmailCode() : await signIn.emailCode.sendCode());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    void attempt(async () => {
      if (step === "email") {
        const value = z.email().safeParse(email.trim());
        if (!value.success) return setError(ary.emailError);
        if (!isLoaded) return setError(ary.unavailable);
        check(signup ? await signUp.create({ emailAddress: value.data })
          : await signIn.create({ identifier: value.data }));
        await sendCode();
        return setStep("code");
      }

      if (step === "code") {
        const code = String(input.get("code")).trim();
        if (!/^[0-9]{6}$/.test(code)) return setError(ary.codeError);
        check(signup ? await signUp.verifications.verifyEmailCode({ code })
          : await signIn.emailCode.verifyCode({ code }));
        if (signup && signUp.missingFields.includes("password")) return setStep("password");
      } else {
        const password = String(input.get("password"));
        if (password.length < 15) return setError(ary.passwordError);
        check(await signUp.update({ password }));
      }

      const flow = signup ? signUp : signIn;
      if (flow.status !== "complete") return setError(ary.unavailable);
      check(await flow.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) return setError(ary.unavailable);
          window.location.assign(decorateUrl(invite ? "/invite" : "/app"));
        },
      }));
    });
  }

  return <>
    <Header />
    <main className="panel narrow">
      <h1>{step === "email" ? (signup ? ary.signUp : ary.signIn)
        : step === "password" ? ary.password : ary.codeTitle}</h1>
      {step === "email" && <p>{ary.emailInfo}</p>}
      {step === "code" && <p>{ary.sent} <bdi dir="ltr">{email}</bdi></p>}
      {step === "password" && <p>{ary.passwordInfo}</p>}
      {signup && !invite && step === "email" && <PilotNotice />}
      <form onSubmit={submit} noValidate>
        {step === "email" && <>
          <label htmlFor="email">{ary.email}</label>
          <input id="email" type="email" autoComplete="email" dir="ltr" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </>}
        {step === "code" && <>
          <label htmlFor="code">{ary.code}</label>
          <input name="code" id="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} />
        </>}
        {step === "password" && <>
          <label htmlFor="password">{ary.password}</label>
          <input type="password" name="password" id="password" dir="ltr" autoComplete="new-password" required />
        </>}
        {signup && <div id="clerk-captcha" />}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? ary.loading : step === "email" ? ary.send : step === "code" ? ary.verify : ary.signUp}
          <ArrowLeft aria-hidden size={21} />
        </button>
        {step === "code" && <button type="button" disabled={busy} onClick={() => attempt(async () => {
          await sendCode();
          setNotice(ary.resent);
        })}>{ary.resend}</button>}
        {step !== "email" && <button type="button" disabled={busy} onClick={() => attempt(async () => {
          if (signup) await signUp.reset();
          else await signIn.reset();
          setStep("email");
        })}>{ary.change}</button>}
      </form>
      {signup && <LegalLinks />}
      <p className="center">{signup ? ary.hasAccount : ary.noAccount}{" "}
        <Link href={(signup ? "/sign-in" : "/sign-up") + (invite ? "?invite=1" : "")}>{signup ? ary.signIn : ary.signUp}</Link>
      </p>
    </main>
  </>;
}
