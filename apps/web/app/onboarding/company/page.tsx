"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-provider";
import { useCompany } from "@/components/company-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { masterDataApi, type CompanyPayload, type UnitSystem } from "@/lib/master-data-api";

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export default function CompanyOnboardingPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, signOut } = useAuth();
  const { refreshCompanies, selectCompany } = useCompany();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace("/login");
    }
  }, [isAuthLoading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: CompanyPayload = {
      name: String(formData.get("name") ?? "").trim(),
      legal_name: optionalValue(formData.get("legal_name")),
      email: optionalValue(formData.get("email")),
      phone: optionalValue(formData.get("phone")),
      address: optionalValue(formData.get("address")),
      default_unit_system: String(formData.get("default_unit_system") ?? "metric") as UnitSystem,
      currency_code: String(formData.get("currency_code") ?? "INR").trim() || "INR",
    };

    setIsSubmitting(true);
    setError(null);
    try {
      const company = await masterDataApi.companies.create(payload);
      selectCompany(company.id);
      await refreshCompanies();
      selectCompany(company.id);
      router.replace("/");
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Unable to create company.";
      if (
        message.toLowerCase().includes("session expired") ||
        message.toLowerCase().includes("unauthorized") ||
        message.toLowerCase().includes("invalid token")
      ) {
        await signOut().catch(() => undefined);
        router.replace("/login");
        return;
      }

      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isAuthLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-slate-200 shadow-sm">
          <CardContent className="p-6 text-center">
            <p className="text-sm font-semibold text-slate-950">Checking your session</p>
            <p className="mt-1 text-sm text-slate-500">Please sign in before creating a company workspace.</p>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-3xl bg-slate-900 p-8 text-white shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-sm font-bold text-slate-950">
            MQ
          </div>
          <h1 className="mt-8 text-3xl font-semibold tracking-tight">
            Set up your MeasureQuote workspace
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            Your company profile scopes clients, projects, measurements, BOQs, quotations, and PDF branding.
          </p>
          <div className="mt-8 space-y-3 text-sm text-slate-300">
            <p>✓ Creates your company record</p>
            <p>✓ Adds you as company owner</p>
            <p>✓ Unlocks the dashboard and project workflow</p>
          </div>
        </section>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Company onboarding</CardTitle>
            <CardDescription>
              Add the basic business details used across quotations and generated PDFs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Company name</span>
                <Input name="name" required />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Legal name</span>
                <Input name="legal_name" />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Email</span>
                <Input name="email" type="email" />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Phone</span>
                <Input name="phone" />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Default unit system</span>
                <select
                  name="default_unit_system"
                  defaultValue="metric"
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  <option value="metric">metric</option>
                  <option value="imperial">imperial</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Currency code</span>
                <Input name="currency_code" maxLength={3} defaultValue="INR" />
              </label>
              <label className="space-y-1.5 md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Address</span>
                <textarea
                  name="address"
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                />
              </label>
              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 md:col-span-2">
                  {error}
                </div>
              ) : null}
              <div className="md:col-span-2">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating workspace..." : "Create company workspace"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
