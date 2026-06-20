import type { ActivityItem } from "@/components/project-workspace/project-workspace-types";
import { formatDate } from "@/lib/quotation-management";
import { cn } from "@/lib/utils";

export function ActivityFeed({ activities }: { activities: ActivityItem[] }) {
  const toneClassName: Record<ActivityItem["tone"], string> = {
    slate: "bg-slate-500",
    blue: "bg-blue-500",
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
  };

  return (
    <div className="space-y-3">
      {activities.map((activity) => (
        <div key={activity.id} className="flex gap-3 rounded-2xl border bg-white p-4">
          <div className={cn("mt-1 h-2.5 w-2.5 rounded-full", toneClassName[activity.tone])} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-slate-950">{activity.label}</p>
              <p className="text-xs text-slate-500">{formatDate(activity.at)}</p>
            </div>
            <p className="mt-1 text-sm text-slate-500">{activity.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
