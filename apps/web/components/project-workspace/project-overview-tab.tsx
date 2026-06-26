import type { WorkspaceTab } from "@/components/project-workspace/project-workspace-types";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Project } from "@/lib/master-data-api";
import { formatMoney } from "@/lib/quotation-management";

type ProjectOverviewTabProps = {
  project: Project;
  boqAmount: number;
  quotationValue: number;
  onTabChange: (tab: WorkspaceTab) => void;
};

const continueActions: Array<{ label: string; tab: WorkspaceTab }> = [
  { label: "Open Rooms", tab: "rooms" },
  { label: "Open Measurements", tab: "measurements" },
  { label: "Open BOQ", tab: "boq" },
  { label: "Open Quotations", tab: "quotations" },
  { label: "Open Documents", tab: "documents" },
];

export function ProjectOverviewTab({
  project,
  boqAmount,
  quotationValue,
  onTabChange,
}: ProjectOverviewTabProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card className="bg-gradient-to-br from-white to-slate-50">
          <CardHeader>
            <CardTitle>Project Focus</CardTitle>
            <CardDescription>Key project context for the workspace.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-2xl font-semibold tracking-[-0.04em] text-slate-950">
                  {project.name}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  {project.project_type ?? "Interior project"}
                </p>
              </div>
              <StatusBadge status={project.status} />
            </div>
            {project.site_address ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Site Address
                </p>
                <p className="mt-2 text-sm font-medium leading-6 text-slate-700">
                  {project.site_address}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Financial Snapshot</CardTitle>
            <CardDescription>Current commercial values from BOQ and quotations.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <SummaryCard label="BOQ Value" value={formatMoney(boqAmount)} hint="Estimated project cost" size="large" />
            <SummaryCard label="Quotation Value" value={formatMoney(quotationValue)} hint="Revenue pipeline" size="large" />
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-950 text-white shadow-lg shadow-slate-950/10">
        <CardHeader>
          <CardTitle className="text-white">Continue Work</CardTitle>
          <CardDescription className="text-slate-300">
            Jump into the active project modules.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {continueActions.map((action) => (
            <Button
              key={action.tab}
              className="h-12 justify-center border-white/10 bg-white/10 text-white hover:bg-white/15"
              variant="outline"
              onClick={() => onTabChange(action.tab)}
            >
              {action.label}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
