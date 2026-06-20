"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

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
  buildRecentActivity,
  loadDashboardData,
  type DashboardActivity,
  type DashboardData,
} from "@/lib/dashboard-data";
import { type ProjectStatus } from "@/lib/master-data-api";
import { formatDate, formatMoney } from "@/lib/quotation-management";

const projectStatuses: ProjectStatus[] = [
  "draft",
  "measuring",
  "quoted",
  "approved",
  "completed",
  "archived",
];

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN").format(value);
}

function activityTone(type: DashboardActivity["type"]) {
  const tones: Record<DashboardActivity["type"], string> = {
    client: "border-blue-200 bg-blue-50 text-blue-700",
    project: "border-slate-200 bg-slate-50 text-slate-700",
    room: "border-violet-200 bg-violet-50 text-violet-700",
    measurement: "border-amber-200 bg-amber-50 text-amber-700",
    boq: "border-emerald-200 bg-emerald-50 text-emerald-700",
    quotation: "border-rose-200 bg-rose-50 text-rose-700",
  };
  return tones[type];
}

export default function DashboardPage() {
  const {
    companies,
    selectedCompany,
    selectedCompanyId,
    isLoading: isCompanyLoading,
    error: companyError,
  } = useCompany();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    if (!selectedCompanyId) {
      setDashboardData(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      setDashboardData(await loadDashboardData(selectedCompanyId));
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
    const pendingPdfs = data?.quotations.filter((quotation) => !quotation.pdf_url).length ?? 0;
    const quotedOrApproved =
      data?.projects.filter((project) => ["quoted", "approved"].includes(project.status)).length ?? 0;

    return {
      totalBoqAmount,
      totalQuotationValue,
      pendingPdfs,
      quotedOrApproved,
    };
  }, [dashboardData]);

  const statusSummary = useMemo(() => {
    return projectStatuses.map((status) => ({
      status,
      count: dashboardData?.projects.filter((project) => project.status === status).length ?? 0,
    }));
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

  const recentActivity = useMemo(() => {
    return dashboardData ? buildRecentActivity(dashboardData) : [];
  }, [dashboardData]);

  const isEmpty =
    dashboardData !== null &&
    dashboardData.clients.length === 0 &&
    dashboardData.projects.length === 0 &&
    dashboardData.quotations.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dashboard"
        title="Interior estimation workspace"
        description="Live company overview from clients, projects, rooms, measurements, BOQ, quotations, and PDFs."
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={loadDashboard} /> : null}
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
            Some dashboard sections are using graceful fallbacks because these API calls failed:{" "}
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
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Company"
              value={formatNumber(companies.length)}
              hint="Active workspace"
            />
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
              label="Rooms"
              value={formatNumber(dashboardData.rooms.length)}
              hint="Total project rooms"
            />
            <MetricCard
              label="Measurement Rows"
              value={formatNumber(dashboardData.measurements.length)}
              hint="Captured measurements"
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
            <MetricCard
              label="PDFs Pending"
              value={formatNumber(dashboardSummary.pendingPdfs)}
              hint="Awaiting PDF generation"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <CardTitle>Recent Projects</CardTitle>
                  <CardDescription>Recently updated projects</CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/projects">View projects</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentProjects.length === 0 ? (
                  <p className="text-sm text-slate-500">No projects available yet.</p>
                ) : (
                  recentProjects.map((project) => (
                    <div
                      key={project.id}
                      className="flex flex-col gap-3 rounded-lg border bg-white p-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div>
                        <p className="font-medium text-slate-950">{project.name}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {project.project_type ?? "No type"} - Updated {formatDate(project.updated_at)}
                        </p>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Project Pipeline</CardTitle>
                <CardDescription>Projects grouped by current stage</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {statusSummary.map(({ status, count }) => (
                  <div key={status} className="flex items-center justify-between rounded-lg border p-3">
                    <StatusBadge status={status} />
                    <span className="text-sm font-semibold text-slate-950">{formatNumber(count)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <Card>
              <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <CardTitle>Recent Quotations</CardTitle>
                  <CardDescription>Latest generated quotations</CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/quotations">View quotations</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentQuotations.length === 0 ? (
                  <p className="text-sm text-slate-500">No quotations generated yet.</p>
                ) : (
                  recentQuotations.map((quotation) => (
                    <div
                      key={quotation.id}
                      className="flex flex-col gap-3 rounded-lg border bg-white p-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div>
                        <p className="font-medium text-slate-950">{quotation.quotation_number}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {quotation.client?.name ?? "No client"} - {quotation.project?.name ?? "No project"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className="capitalize">{quotation.status}</Badge>
                        <p className="text-sm font-semibold text-slate-950">
                          {formatMoney(quotation.total)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Activity Feed</CardTitle>
                <CardDescription>Latest updates across your workspace</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentActivity.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity available yet.</p>
                ) : (
                  recentActivity.map((activity) => (
                    <div key={activity.id} className="flex gap-3 rounded-lg border bg-white p-4">
                      <Badge className={activityTone(activity.type)}>{activity.type}</Badge>
                      <div>
                        <p className="text-sm font-semibold text-slate-950">{activity.label}</p>
                        <p className="mt-1 text-sm text-slate-500">{activity.description}</p>
                        <p className="mt-1 text-xs text-slate-400">{formatDate(activity.timestamp)}</p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
