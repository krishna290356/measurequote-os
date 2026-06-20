import { FileText, ListChecks, MapPin, Plus, ReceiptText, Ruler } from "lucide-react";

import type { WorkflowStep } from "@/components/project-workspace/project-workspace-types";
import { StepperItem } from "@/components/project-workspace/project-workspace-summary";
import { shortDate } from "@/components/project-workspace/project-workspace-utils";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Client, Project } from "@/lib/master-data-api";
import type { Quotation } from "@/lib/quotation-api";

type ProjectWorkspaceHeaderProps = {
  project: Project;
  client: Client | null;
  roomsCount: number;
  boqCount: number;
  latestQuotation: Quotation | undefined;
  workflowSteps: WorkflowStep[];
  busyAction: string | null;
  onAddRoom: () => void;
  onAddMeasurement: () => void;
  onGenerateBoq: () => void;
  onGenerateQuotation: () => void;
  onPdfAction: () => void;
};

export function ProjectWorkspaceHeader({
  project,
  client,
  roomsCount,
  boqCount,
  latestQuotation,
  workflowSteps,
  busyAction,
  onAddRoom,
  onAddMeasurement,
  onGenerateBoq,
  onGenerateQuotation,
  onPdfAction,
}: ProjectWorkspaceHeaderProps) {
  return (
    <section className="overflow-hidden rounded-3xl border bg-white shadow-sm">
      <div className="border-b bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white md:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Badge className="border-white/20 bg-white/10 text-white">Project Workspace</Badge>
              <StatusBadge status={project.status} />
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{project.name}</h1>
            <p className="mt-3 text-sm text-slate-300">
              {client?.name ?? "Unknown client"} - {project.project_type ?? "Interior project"}
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-sm text-slate-300">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                {project.site_address ?? "No site address"}
              </span>
              <span>Created {shortDate(project.created_at)}</span>
              <span>Updated {shortDate(project.updated_at)}</span>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 xl:w-[430px]">
            <Button variant="secondary" onClick={onAddRoom}>
              <Plus className="mr-2 h-4 w-4" />
              Add Room
            </Button>
            <Button variant="secondary" disabled={roomsCount === 0} onClick={onAddMeasurement}>
              <Ruler className="mr-2 h-4 w-4" />
              Add Measurement
            </Button>
            <Button variant="secondary" disabled={busyAction === "generate-boq"} onClick={onGenerateBoq}>
              <ListChecks className="mr-2 h-4 w-4" />
              Generate BOQ
            </Button>
            <Button
              variant="secondary"
              disabled={boqCount === 0 || busyAction === "generate-quotation"}
              onClick={onGenerateQuotation}
            >
              <ReceiptText className="mr-2 h-4 w-4" />
              Generate Quotation
            </Button>
            <Button className="sm:col-span-2" disabled={!latestQuotation || busyAction === "generate-pdf"} onClick={onPdfAction}>
              <FileText className="mr-2 h-4 w-4" />
              {latestQuotation?.pdf_url ? "Download Latest PDF" : "Generate PDF"}
            </Button>
          </div>
        </div>
      </div>

      <div className="p-5 md:p-6">
        <div className="grid gap-4 lg:grid-cols-5">
          {workflowSteps.map((step, index) => (
            <StepperItem key={step.label} label={step.label} active={step.active} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
