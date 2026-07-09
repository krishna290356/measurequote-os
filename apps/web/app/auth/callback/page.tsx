"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isEmailVerified, signOutCurrentUser, storeSessionFromUrl } from "@/lib/supabase-auth";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Completing verification...");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function completeCallback() {
      try {
        const result = await storeSessionFromUrl();
        if (result.error) {
          setError(result.error);
          return;
        }

        if (result.session?.user && isEmailVerified(result.session.user)) {
          await signOutCurrentUser().catch(() => undefined);
          router.replace("/login?verified=1");
          return;
        }

        setMessage("Please verify your email before continuing.");
        router.replace(`/verify-email?email=${encodeURIComponent(result.session?.user.email ?? "")}`);
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Unable to complete verification.");
      }
    }

    void completeCallback();
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md border-slate-200 shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-sm font-bold text-white">
            QX
          </div>
          <div>
            <CardTitle className="text-2xl">Account verification</CardTitle>
            <CardDescription>{message}</CardDescription>
          </div>
        </CardHeader>
        {error ? (
          <CardContent>
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          </CardContent>
        ) : null}
      </Card>
    </main>
  );
}
