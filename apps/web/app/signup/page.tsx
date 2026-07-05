"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AuthRateLimitError, resendVerificationEmail } from "@/lib/supabase-auth";

type SignupFormErrors = {
  email?: string;
  fullName?: string;
  password?: string;
};

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string) {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export default function SignupPage() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<SignupFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  function validateSignupForm(fullName: string, email: string, password: string) {
    const nextErrors: SignupFormErrors = {};
    if (fullName.length < 2) {
      nextErrors.fullName = "Full name is required.";
    }
    if (!isValidEmail(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!isValidPassword(password)) {
      nextErrors.password = "Password must be at least 8 characters and include a number.";
    }
    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("full_name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    const nextErrors = validateSignupForm(fullName, email, password);
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      setError(null);
      setPendingVerificationEmail(null);
      return;
    }

    setIsSubmitting(true);
    setFormErrors({});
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
      if (caughtError instanceof AuthRateLimitError) {
        setError(caughtError.message);
        return;
      }

      const message = caughtError instanceof Error ? caughtError.message : "Unable to create account.";
      setError(message);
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
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Full name</span>
              <Input name="full_name" autoComplete="name" aria-invalid={Boolean(formErrors.fullName)} />
              {formErrors.fullName ? <span className="text-xs font-medium text-red-600">{formErrors.fullName}</span> : null}
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <Input name="email" type="email" autoComplete="email" aria-invalid={Boolean(formErrors.email)} />
              {formErrors.email ? <span className="text-xs font-medium text-red-600">{formErrors.email}</span> : null}
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <Input
                name="password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(formErrors.password)}
              />
              {formErrors.password ? <span className="text-xs font-medium text-red-600">{formErrors.password}</span> : null}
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
