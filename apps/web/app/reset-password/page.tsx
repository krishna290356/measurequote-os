"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { signOutCurrentUser, storeSessionFromUrl, updateCurrentUserPassword } from "@/lib/supabase-auth";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [isRecoveringSession, setIsRecoveringSession] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function recoverSession() {
      setError(null);
      try {
        const result = await storeSessionFromUrl();
        if (result.error) {
          setError(result.error);
        }
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Unable to open reset link.");
      } finally {
        setIsRecoveringSession(false);
      }
    }

    void recoverSession();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await updateCurrentUserPassword(password);
      await signOutCurrentUser();
      router.replace("/login?reset=1");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to update password.");
    } finally {
      setIsSubmitting(false);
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
            <CardTitle className="text-2xl">Create new password</CardTitle>
            <CardDescription>Choose a new password for your MeasureQuote OS account.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">New password</span>
              <Input name="password" type="password" autoComplete="new-password" minLength={6} required />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Confirm password</span>
              <Input name="confirm_password" type="password" autoComplete="new-password" minLength={6} required />
            </label>
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}
            <Button className="w-full" type="submit" disabled={isSubmitting || isRecoveringSession}>
              {isRecoveringSession ? "Opening reset link..." : isSubmitting ? "Updating..." : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
