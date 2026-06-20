"use client";

import { Building2, LogOut, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/auth-provider";
import { useCompany } from "@/components/company-provider";
import { navigationItems } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

const publicRoutes = ["/login", "/signup"];
const onboardingRoute = "/onboarding/company";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading: isAuthLoading, signOut } = useAuth();
  const { companies, selectedCompany, selectedCompanyId, selectCompany, isLoading, error } =
    useCompany();
  const isPublicRoute = publicRoutes.includes(pathname);
  const isOnboardingRoute = pathname === onboardingRoute;

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!user && !isPublicRoute) {
      router.replace("/login");
      return;
    }

    if (user && isPublicRoute) {
      router.replace("/");
    }
  }, [isAuthLoading, isPublicRoute, router, user]);

  useEffect(() => {
    if (isAuthLoading || !user || isLoading || isPublicRoute) {
      return;
    }

    if (companies.length === 0 && !isOnboardingRoute) {
      router.replace(onboardingRoute);
      return;
    }

    if (companies.length > 0 && isOnboardingRoute) {
      router.replace("/");
    }
  }, [
    companies.length,
    isAuthLoading,
    isLoading,
    isOnboardingRoute,
    isPublicRoute,
    router,
    user,
  ]);

  async function handleLogout() {
    await signOut();
    router.replace("/login");
  }

  if (isPublicRoute || isOnboardingRoute) {
    return <div className="min-h-screen bg-slate-50">{children}</div>;
  }

  if (isAuthLoading || !user || (isLoading && companies.length === 0)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-2xl border bg-white px-6 py-5 text-center shadow-sm">
          <p className="text-sm font-semibold text-slate-950">Loading workspace</p>
          <p className="mt-1 text-sm text-slate-500">Checking your session and company access...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r bg-white px-4 py-5 lg:block">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
            MQ
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-950">MeasureQuote OS</p>
            <p className="text-xs text-slate-500">Interior estimation suite</p>
          </div>
        </div>

        <nav className="space-y-1">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950",
                  isActive && "bg-slate-900 text-white hover:bg-slate-900 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.title}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-5 left-4 right-4 rounded-xl border bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">
            {selectedCompany?.name ?? "No company selected"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {selectedCompany
              ? `${selectedCompany.default_unit_system} units - ${selectedCompany.currency_code} quotations`
              : "Create or seed a company to begin"}
          </p>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-1 items-center gap-3">
              <div className="lg:hidden">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
                  MQ
                </div>
              </div>
              <div className="relative hidden max-w-md flex-1 md:block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" placeholder="Search clients, projects, quotations..." />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border bg-white px-3 py-1.5 shadow-sm sm:flex">
                <Building2 className="h-4 w-4 text-slate-400" />
                <select
                  className="max-w-48 bg-transparent text-sm font-medium text-slate-700 outline-none"
                  value={selectedCompanyId ?? ""}
                  disabled={isLoading || companies.length === 0}
                  onChange={(event) => selectCompany(event.target.value)}
                  aria-label="Select company"
                >
                  {companies.length === 0 ? (
                    <option value="">{error ? "Company load failed" : "No companies"}</option>
                  ) : (
                    companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <Button variant="outline" size="sm">
                New project
              </Button>
              <div className="hidden rounded-full border bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm md:block">
                {user.email ?? "Signed in"}
              </div>
              <Button variant="ghost" size="sm" onClick={() => void handleLogout()}>
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
