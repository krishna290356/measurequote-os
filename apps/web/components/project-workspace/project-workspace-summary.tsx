import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function SummaryCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">{label}</p>
        <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
        <p className="mt-1 text-sm text-slate-500">{hint}</p>
      </CardContent>
    </Card>
  );
}

export function StepperItem({ label, active, index }: { label: string; active: boolean; index: number }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
          active
            ? "border-blue-600 bg-blue-600 text-white shadow-sm shadow-blue-200"
            : "border-slate-200 bg-white text-slate-400",
        )}
      >
        {index + 1}
      </div>
      <div className="min-w-0">
        <p className={cn("truncate text-sm font-semibold", active ? "text-slate-950" : "text-slate-500")}>
          {label}
        </p>
        <p className="text-xs text-slate-400">{active ? "Active" : "Pending"}</p>
      </div>
    </div>
  );
}
