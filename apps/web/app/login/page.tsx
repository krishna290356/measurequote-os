"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { resendVerificationEmail } from "@/lib/supabase-auth";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    setIsSubmitting(true);
    setError(null);
    setResendError(null);
    setResendMessage(null);
    setUnverifiedEmail(null);
    try {
      await signIn(email, password);
      router.replace("/");
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Unable to sign in.";
      setError(message);
      if (message.toLowerCase().includes("verify your email")) {
        setUnverifiedEmail(email);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!unverifiedEmail) {
      return;
    }

    setIsResending(true);
    setResendError(null);
    setResendMessage(null);
    try {
      await resendVerificationEmail(unverifiedEmail);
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
            <CardTitle className="text-2xl">Welcome back</CardTitle>
            <CardDescription>
              Sign in to manage measurements, BOQs, quotations, and PDFs.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <Input name="email" type="email" autoComplete="email" required />
            </label>
            <label className="space-y-1.5">
              <span className="flex items-center justify-between gap-3 text-sm font-medium text-slate-700">
                Password
                <Link className="text-xs font-semibold text-slate-950 underline-offset-4 hover:underline" href="/forgot-password">
                  Forgot password?
                </Link>
              </span>
              <Input name="password" type="password" autoComplete="current-password" required />
            </label>
            {searchParams.get("verified") ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Email verified. You can now sign in.
              </div>
            ) : null}
            {searchParams.get("reset") ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Password updated. Sign in with your new password.
              </div>
            ) : null}
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}
            {unverifiedEmail ? (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                <p>Need a new verification email for {unverifiedEmail}?</p>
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
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">
            New to MeasureQuote OS?{" "}
            <Link className="font-medium text-slate-950 underline-offset-4 hover:underline" href="/signup">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div />}>
      <LoginContent />
    </Suspense>
  );
}
