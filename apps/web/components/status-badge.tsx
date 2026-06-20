"use client";

import { Badge } from "@/components/ui/badge";
import type { ProjectStatus } from "@/lib/master-data-api";
import { cn } from "@/lib/utils";

const statusStyles: Record<ProjectStatus, string> = {
  draft: "border-slate-200 bg-slate-50 text-slate-700",
  measuring: "border-blue-200 bg-blue-50 text-blue-700",
  quoted: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  completed: "border-violet-200 bg-violet-50 text-violet-700",
  archived: "border-zinc-200 bg-zinc-100 text-zinc-500",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <Badge className={cn("capitalize", statusStyles[status])}>
      {status.replace("_", " ")}
    </Badge>
  );
}
