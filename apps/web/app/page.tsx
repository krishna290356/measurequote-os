"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useCompany } from "@/components/company-provider";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { LoadingState } from "@/components/loading-state";
import { MetricCard } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  loadDashboardData,
  type DashboardQuotation,
  type DashboardData,
} from "@/lib/dashboard-data";
import { type Client, type Project } from "@/lib/master-data-api";
import { formatDate, formatMoney } from "@/lib/quotation-management";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN").format(value);
}

function DashboardSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function DashboardEmptyCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-10 text-center">
      <p className="text-sm font-semibold text-slate-700">{message}</p>
    </div>
  );
}

function RecentProjectCard({
  project,
  client,
}: {
  project: Project;
  client: Client | null;
}) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold tracking-[-0.01em] text-slate-950">{project.name}</p>
            <p className="mt-1 text-sm text-slate-500">{client?.name ?? "No client linked"}</p>
          </div>
          <StatusBadge status={project.status} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Last updated</p>
          <p className="mt-1 text-sm font-medium text-slate-700">
            {formatDate(project.updated_at ?? project.created_at)}
          </p>
        </div>
      </div>
      <Button className="mt-5 w-full" variant="outline" asChild>
        <Link href={`/projects/${project.id}`}>Open Project</Link>
      </Button>
    </div>
  );
}

function RecentQuotationCard({ quotation }: { quotation: DashboardQuotation }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold tracking-[-0.01em] text-slate-950">
              {quotation.quotation_number}
            </p>
            <p className="mt-1 text-sm text-slate-500">{quotation.client?.name ?? "No client"}</p>
          </div>
          <Badge className="capitalize">{quotation.status}</Badge>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Amount</p>
            <p className="mt-1 text-xl font-semibold tracking-[-0.03em] text-slate-950">
              {formatMoney(quotation.total)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Created</p>
            <p className="mt-1 text-sm font-medium text-slate-700">{formatDate(quotation.created_at)}</p>
          </div>
        </div>
      </div>
      <Button className="mt-5 w-full" variant="outline" asChild>
        <Link href={`/quotations/${quotation.id}`}>Open</Link>
      </Button>
    </div>
  );
}

function QuickActionCard() {
  const actions = [
    { label: "+ New Client", href: "/clients" },
    { label: "+ New Project", href: "/projects" },
    { label: "+ Generate BOQ", href: "/boq" },
    { label: "+ Generate Quotation", href: "/quotations" },
  ];

  return (
    <Card className="bg-slate-950 text-white shadow-lg shadow-slate-950/10">
      <CardHeader>
        <CardTitle className="text-white">Quick Actions</CardTitle>
        <CardDescription className="text-slate-300">
          Jump into the core workflows without leaving the workspace.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {actions.map((action) => (
          <Button
            key={action.href}
            className="h-12 min-w-0 w-full justify-center border-white/10 bg-white/10 px-3 text-center text-white hover:bg-white/15"
            variant="outline"
            asChild
          >
            <Link href={action.href}>
              <span className="min-w-0 truncate">{action.label}</span>
            </Link>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const {
    selectedCompanyId,
    isLoading: isCompanyLoading,
    error: companyError,
  } = useCompany();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard(options: { force?: boolean } = {}) {
    if (!selectedCompanyId) {
      setDashboardData(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      setDashboardData(await loadDashboardData(selectedCompanyId, options));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load dashboard data.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, [selectedCompanyId]);

  const dashboardSummary = useMemo(() => {
    const data = dashboardData;
    const totalBoqAmount = data?.boqItems.reduce((total, item) => total + Number(item.amount), 0) ?? 0;
    const totalQuotationValue =
      data?.quotations.reduce((total, quotation) => total + Number(quotation.total), 0) ?? 0;

    return {
      totalBoqAmount,
      totalQuotationValue,
    };
  }, [dashboardData]);

  const clientById = useMemo(() => {
    return new Map((dashboardData?.clients ?? []).map((client) => [client.id, client]));
  }, [dashboardData]);

  const recentProjects = useMemo(() => {
    return [...(dashboardData?.projects ?? [])]
      .sort((first, second) => {
        return new Date(second.updated_at).getTime() - new Date(first.updated_at).getTime();
      })
      .slice(0, 5);
  }, [dashboardData]);

  const recentQuotations = useMemo(() => {
    return [...(dashboardData?.quotations ?? [])]
      .sort((first, second) => {
        return new Date(second.created_at).getTime() - new Date(first.created_at).getTime();
      })
      .slice(0, 5);
  }, [dashboardData]);

  const isEmpty =
    dashboardData !== null &&
    dashboardData.clients.length === 0 &&
    dashboardData.projects.length === 0 &&
    dashboardData.quotations.length === 0;

  return (
    <div className="mq-page">
      <PageHeader
        eyebrow="Dashboard"
        title="Workspace Home"
        description="A focused command center for clients, projects, BOQs, and quotations."
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={() => loadDashboard({ force: true })} /> : null}
      {isCompanyLoading || isLoading ? <LoadingState label="Loading live dashboard..." /> : null}

      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or create a company to see live dashboard metrics."
          action="Open settings"
          onAction={() => {
            window.location.href = "/settings";
          }}
        />
      ) : null}

      {dashboardData?.unavailable.length ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4 text-sm font-medium text-amber-800">
            Some dashboard sections could not refresh right now:{" "}
            {Array.from(new Set(dashboardData.unavailable)).join(", ")}.
          </CardContent>
        </Card>
      ) : null}

      {isEmpty ? (
        <EmptyState
          title="No live records yet"
          description="Create clients and projects to populate the dashboard with operational data."
          action="Create project"
          onAction={() => {
            window.location.href = "/projects";
          }}
        />
      ) : null}

      {dashboardData ? (
        <>
          <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Clients"
              value={formatNumber(dashboardData.clients.length)}
              hint="Registered clients"
            />
            <MetricCard
              label="Projects"
              value={formatNumber(dashboardData.projects.length)}
              hint="Active projects"
            />
            <MetricCard
              label="Estimated Cost"
              value={formatMoney(dashboardSummary.totalBoqAmount)}
              hint="Total BOQ value"
            />
            <MetricCard
              label="Revenue Pipeline"
              value={formatMoney(dashboardSummary.totalQuotationValue)}
              hint="Total quotation value"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
            <div className="space-y-6">
              <DashboardSection
                title="Recent Projects"
                description="Latest project workspaces updated by your team."
                action={
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/projects">View all</Link>
                  </Button>
                }
              >
                {recentProjects.length === 0 ? (
                  <DashboardEmptyCard message="No projects yet" />
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {recentProjects.map((project) => (
                      <RecentProjectCard
                        key={project.id}
                        project={project}
                        client={clientById.get(project.client_id) ?? null}
                      />
                    ))}
                  </div>
                )}
              </DashboardSection>

              <DashboardSection
                title="Recent Quotations"
                description="Latest commercial documents generated from BOQ."
                action={
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/quotations">View all</Link>
                  </Button>
                }
              >
                {recentQuotations.length === 0 ? (
                  <DashboardEmptyCard message="No quotations yet" />
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {recentQuotations.map((quotation) => (
                      <RecentQuotationCard key={quotation.id} quotation={quotation} />
                    ))}
                  </div>
                )}
              </DashboardSection>
            </div>

            <div className="xl:sticky xl:top-24 xl:self-start">
              <QuickActionCard />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
