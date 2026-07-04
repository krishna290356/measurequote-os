"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { resendVerificationEmail } from "@/lib/supabase-auth";

export default function SignupPage() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("full_name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    setIsSubmitting(true);
    setError(null);
    setResendError(null);
    setResendMessage(null);
    setVerificationMessage(null);
    setPendingVerificationEmail(null);
    try {
      const result = await signUp(email, password, fullName);
      if (result.needsEmailVerification) {
        setPendingVerificationEmail(result.email);
        setVerificationMessage("Account created. Please verify your email before continuing.");
        return;
      }
      router.replace("/onboarding/company");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to create account.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!pendingVerificationEmail) {
      return;
    }

    setIsResending(true);
    setResendError(null);
    setResendMessage(null);
    try {
      await resendVerificationEmail(pendingVerificationEmail);
      setResendMessage("Verification email sent. Please check your inbox.");
    } catch (caughtError) {
      setResendError(caughtError instanceof Error ? caughtError.message : "Unable to resend verification email.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md border-slate-200 shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-sm font-bold text-white">
            MQ
          </div>
          <div>
            <CardTitle className="text-2xl">Create your account</CardTitle>
            <CardDescription>
              Create your account, verify your email, then set up your company workspace.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Full name</span>
              <Input name="full_name" autoComplete="name" />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <Input name="email" type="email" autoComplete="email" required />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <Input name="password" type="password" autoComplete="new-password" minLength={6} required />
            </label>
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}
            {pendingVerificationEmail ? (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                <p>{verificationMessage}</p>
                <p>We sent a verification link to {pendingVerificationEmail}.</p>
                <Button
                  className="w-full"
                  type="button"
                  variant="outline"
                  onClick={handleResendVerification}
                  disabled={isResending}
                >
                  {isResending ? "Sending..." : "Resend verification email"}
                </Button>
                {resendMessage ? <p className="text-emerald-700">{resendMessage}</p> : null}
                {resendError ? <p className="text-red-700">{resendError}</p> : null}
              </div>
            ) : null}
            <Button className="w-full" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create account"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link className="font-medium text-slate-950 underline-offset-4 hover:underline" href="/login">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
