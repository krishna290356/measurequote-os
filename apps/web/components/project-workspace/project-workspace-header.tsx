import { FileText, ListChecks, MapPin, Plus, ReceiptText, Ruler } from "lucide-react";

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
  busyAction,
  onAddRoom,
  onAddMeasurement,
  onGenerateBoq,
  onGenerateQuotation,
  onPdfAction,
}: ProjectWorkspaceHeaderProps) {
  const mobileActionClass = "h-9 px-2 text-xs md:h-10 md:px-4 md:text-sm";
  const mobileActionIconClass = "mr-1.5 h-3.5 w-3.5 md:mr-2 md:h-4 md:w-4";

  return (
    <section className="overflow-hidden rounded-3xl border bg-white shadow-sm">
      <div className="border-b bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4 text-white md:p-8">
        <div className="flex flex-col gap-4 md:gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <div className="mb-2 flex flex-wrap items-center gap-2 md:mb-4 md:gap-3">
              <Badge className="border-white/20 bg-white/10 text-white">Project Workspace</Badge>
              <StatusBadge status={project.status} />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-4xl">{project.name}</h1>
            <p className="mt-2 text-xs text-slate-300 md:mt-3 md:text-sm">
              {client?.name ?? "Unknown client"} - {project.project_type ?? "Interior project"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300 md:mt-5 md:gap-4 md:text-sm">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                {project.site_address ?? "No site address"}
              </span>
              <span>Created {shortDate(project.created_at)}</span>
              <span>Updated {shortDate(project.updated_at)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 xl:w-[430px]">
            <Button variant="secondary" className={mobileActionClass} onClick={onAddRoom}>
              <Plus className={mobileActionIconClass} />
              Add Room
            </Button>
            <Button variant="secondary" className={mobileActionClass} disabled={roomsCount === 0} onClick={onAddMeasurement}>
              <Ruler className={mobileActionIconClass} />
              Add Measurement
            </Button>
            <Button variant="secondary" className={mobileActionClass} disabled={busyAction === "generate-boq"} onClick={onGenerateBoq}>
              <ListChecks className={mobileActionIconClass} />
              Generate BOQ
            </Button>
            <Button
              variant="secondary"
              className={mobileActionClass}
              disabled={boqCount === 0 || busyAction === "generate-quotation"}
              onClick={onGenerateQuotation}
            >
              <ReceiptText className={mobileActionIconClass} />
              Generate Quotation
            </Button>
            <Button className={`col-span-2 ${mobileActionClass}`} disabled={!latestQuotation || busyAction === "generate-pdf"} onClick={onPdfAction}>
              <FileText className={mobileActionIconClass} />
              {latestQuotation?.pdf_url ? "Download Latest PDF" : "Generate PDF"}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
