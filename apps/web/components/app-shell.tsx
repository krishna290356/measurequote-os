"use client";

import { Building2, LogOut, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/auth-provider";
import { useCompany } from "@/components/company-provider";
import { navigationItems } from "@/lib/demo-data";
import { isEmailVerified } from "@/lib/supabase-auth";
import { cn } from "@/lib/utils";

const publicRoutes = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/auth/callback"];
const onboardingRoute = "/onboarding/company";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading: isAuthLoading, signOut } = useAuth();
  const { companies, selectedCompany, selectedCompanyId, selectCompany, isLoading, error } =
    useCompany();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isPublicRoute = publicRoutes.includes(pathname);
  const isOnboardingRoute = pathname === onboardingRoute;
  const showCommandHeader = pathname === "/";

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!user && !isPublicRoute) {
      router.replace("/login");
      return;
    }

    if (user && !isEmailVerified(user)) {
      if (pathname !== "/verify-email" && pathname !== "/auth/callback") {
        router.replace(`/verify-email?email=${encodeURIComponent(user.email ?? "")}`);
      }
      return;
    }

    if (!user || !isPublicRoute || isLoading) {
      return;
    }

    if (error) {
      router.replace("/");
      return;
    }

    if (companies.length === 0) {
      router.replace(onboardingRoute);
      return;
    }

    router.replace("/");
  }, [companies.length, error, isAuthLoading, isLoading, isPublicRoute, pathname, router, user]);

  useEffect(() => {
    if (isAuthLoading || !user || isLoading || isPublicRoute || error) {
      return;
    }

    if (!isEmailVerified(user)) {
      router.replace(`/verify-email?email=${encodeURIComponent(user.email ?? "")}`);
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
    error,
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

  if (isPublicRoute) {
    return <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.08),_transparent_32%),#f8fafc]">{children}</div>;
  }

  if (isAuthLoading || !user || (isLoading && companies.length === 0)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 text-center shadow-soft">
          <p className="text-sm font-semibold text-slate-950">Loading workspace</p>
          <p className="mt-1 text-sm text-slate-500">Checking your session and company access...</p>
        </div>
      </div>
    );
  }

  if (isOnboardingRoute) {
    if (isLoading || error || companies.length > 0) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 text-center shadow-soft">
            <p className="text-sm font-semibold text-slate-950">Loading workspace</p>
            <p className="mt-1 text-sm text-slate-500">Checking your session and company access...</p>
          </div>
        </div>
      );
    }

    return <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.08),_transparent_32%),#f8fafc]">{children}</div>;
  }

  if (!error && companies.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 text-center shadow-soft">
          <p className="text-sm font-semibold text-slate-950">Loading workspace</p>
          <p className="mt-1 text-sm text-slate-500">Checking your session and company access...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.07),_transparent_30%),#f8fafc]">
      <aside className="fixed inset-y-0 left-0 hidden w-[272px] border-r border-slate-200 bg-white/95 px-3.5 py-5 shadow-sm backdrop-blur lg:block">
        <div className="mb-7 flex items-center gap-3 px-1.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-sm font-bold text-white shadow-lg shadow-slate-950/15">
            MQ
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[-0.01em] text-slate-950">MeasureQuote OS</p>
            <p className="text-xs text-slate-500">Interior estimation suite</p>
          </div>
        </div>

        <nav className="space-y-[0.32rem]">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950",
                  isActive && "bg-slate-950 text-white shadow-sm shadow-slate-950/10 hover:bg-slate-950 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.title}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-5 left-3.5 right-3.5 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-3.5 shadow-sm">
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

      <div className="lg:pl-[272px]">
        {showCommandHeader ? (
          <>
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm shadow-slate-950/[0.03] backdrop-blur md:hidden">
              <div className="space-y-4 px-4 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-sm font-bold text-white shadow-lg shadow-slate-950/15">
                      MQ
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold tracking-[-0.01em] text-slate-950">MeasureQuote OS</p>
                      <p className="truncate text-xs text-slate-500">Interior estimation suite</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle mobile navigation"
                    aria-expanded={isMobileMenuOpen}
                    onClick={() => setIsMobileMenuOpen((current) => !current)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm"
                  >
                    {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                  </button>
                </div>

                {isMobileMenuOpen ? (
                  <nav className="grid gap-2 rounded-3xl border border-slate-200 bg-slate-50/80 p-2">
                    {navigationItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={cn(
                            "flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-slate-600",
                            isActive && "bg-white text-slate-950 shadow-sm",
                          )}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="truncate">{item.title}</span>
                        </Link>
                      );
                    })}
                  </nav>
                ) : null}

                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input className="h-11 rounded-2xl pl-9" placeholder="Search clients, projects, quotations..." />
                  </div>
                  <div className="flex min-h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 shadow-sm">
                    <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                    <select
                      className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-700 outline-none"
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
                  <div className="grid grid-cols-[1fr_minmax(0,1fr)_auto] gap-2">
                    <Button variant="outline" size="sm" className="h-11 rounded-2xl" asChild>
                      <Link href="/projects">New project</Link>
                    </Button>
                    <div className="flex min-w-0 items-center justify-center rounded-2xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm">
                      <span className="truncate">{user.email ?? "Signed in"}</span>
                    </div>
                    <Button variant="ghost" size="sm" className="h-11 rounded-2xl px-3" onClick={() => void handleLogout()}>
                      <LogOut className="h-4 w-4" />
                      <span className="sr-only">Logout</span>
                    </Button>
                  </div>
                </div>
              </div>
            </header>

            <header className="sticky top-0 z-20 hidden border-b border-slate-200 bg-white/90 backdrop-blur md:block">
              <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <div className="flex flex-1 items-center gap-3">
                  <div className="lg:hidden">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-xs font-bold text-white">
                      MQ
                    </div>
                  </div>
                  <div className="relative hidden max-w-md flex-1 md:block">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input className="pl-9" placeholder="Search clients, projects, quotations..." />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm sm:flex">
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
                  <div className="hidden rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm md:block">
                    {user.email ?? "Signed in"}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void handleLogout()}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                  </Button>
                </div>
              </div>
            </header>
          </>
        ) : null}

        <main className="px-4 pb-28 pt-5 sm:px-6 md:py-6 lg:px-8">{children}</main>
      </div>

      <nav className="fixed inset-x-3 bottom-3 z-40 rounded-3xl border border-slate-200 bg-white/95 p-2 shadow-2xl shadow-slate-950/15 backdrop-blur md:hidden">
        <div className="grid grid-cols-5 gap-1">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-[10px] font-semibold text-slate-500",
                  isActive && "bg-slate-950 text-white shadow-sm shadow-slate-950/10",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="w-full truncate text-center">{item.title}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
