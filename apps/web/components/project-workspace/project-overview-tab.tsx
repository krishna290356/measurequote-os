import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { ActivityFeed } from "@/components/project-workspace/activity-feed";
import type { ActivityItem, WorkflowStep } from "@/components/project-workspace/project-workspace-types";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BoqItem } from "@/lib/boq-api";
import type { MeasurementRow } from "@/lib/measurement-api";
import type { Client, Project, Room } from "@/lib/master-data-api";
import type { Quotation } from "@/lib/quotation-api";
import { formatMoney } from "@/lib/quotation-management";

type ProjectOverviewTabProps = {
  project: Project;
  client: Client | null;
  rooms: Room[];
  measurements: MeasurementRow[];
  boqItems: BoqItem[];
  quotations: Quotation[];
  latestQuotation: Quotation | undefined;
  workflowSteps: WorkflowStep[];
  activityFeed: ActivityItem[];
  nextAction: string;
  onContinue: () => void;
  onGenerateQuotation: () => void;
  onOpenPdf: (quotation: Quotation) => void;
};

export function ProjectOverviewTab({
  project,
  client,
  latestQuotation,
  workflowSteps,
  activityFeed,
  nextAction,
  onContinue,
  onGenerateQuotation,
  onOpenPdf,
}: ProjectOverviewTabProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Project Summary</CardTitle>
            <CardDescription>{project.notes ?? "No project notes have been saved yet."}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Type</p>
              <p className="mt-1 font-semibold text-slate-950">{project.project_type ?? "Interior project"}</p>
            </div>
            <div className="rounded-2xl border bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Status</p>
              <div className="mt-1"><StatusBadge status={project.status} /></div>
            </div>
            <div className="rounded-2xl border bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Site</p>
              <p className="mt-1 font-semibold text-slate-950">{project.site_address ?? "No site address"}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workflow Progress</CardTitle>
            <CardDescription>Based on available measurements, BOQ, quotations, PDFs, and project status.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-5">
            {workflowSteps.map((step, index) => (
              <div key={step.label} className={step.active ? "rounded-2xl border border-blue-200 bg-blue-50 p-4" : "rounded-2xl border bg-white p-4"}>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Step {index + 1}</p>
                <p className="mt-2 font-semibold text-slate-950">{step.label}</p>
                <p className="mt-1 text-sm text-slate-500">{step.active ? "Completed or active" : "Pending"}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest updates across rooms, measurements, BOQ, quotations, and PDFs.</CardDescription>
          </CardHeader>
          <CardContent>
            {activityFeed.length === 0 ? (
              <EmptyState title="No activity yet" description="Activity appears as project data is created or updated." action="Refresh" />
            ) : (
              <ActivityFeed activities={activityFeed.slice(0, 6)} />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Client Details</CardTitle>
            <CardDescription>Linked client record for this project.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-lg font-semibold text-slate-950">{client?.name ?? "Unknown client"}</p>
            <p className="text-slate-500">{client?.email ?? "No email"}</p>
            <p className="text-slate-500">{client?.phone ?? "No phone"}</p>
            <p className="text-slate-500">{client?.billing_address ?? "No billing address"}</p>
          </CardContent>
        </Card>

        <Card className="border-blue-100 bg-blue-50/70">
          <CardHeader>
            <CardTitle>Suggested Next Action</CardTitle>
            <CardDescription>{nextAction}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={onContinue}>
              Continue workflow <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Quotation</CardTitle>
            <CardDescription>Latest quotation generated for this project.</CardDescription>
          </CardHeader>
          <CardContent>
            {latestQuotation ? (
              <div className="space-y-3">
                <p className="text-xl font-semibold text-slate-950">{latestQuotation.quotation_number}</p>
                <p className="text-sm text-slate-500">Total {formatMoney(latestQuotation.total)} - Version {latestQuotation.version}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" asChild><Link href={`/quotations/${latestQuotation.id}`}>View</Link></Button>
                  <Button size="sm" disabled={!latestQuotation.pdf_url} onClick={() => onOpenPdf(latestQuotation)}>Open PDF</Button>
                </div>
              </div>
            ) : (
              <EmptyState title="No quotation yet" description="Generate a quotation from BOQ once rates are ready." action="Generate quotation" onAction={onGenerateQuotation} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
