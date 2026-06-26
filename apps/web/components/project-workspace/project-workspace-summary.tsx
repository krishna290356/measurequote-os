import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function SummaryCard({
  label,
  value,
  hint,
  size = "default",
  tone = "default",
}: {
  label: string;
  value: string;
  hint: string;
  size?: "default" | "large";
  tone?: "default" | "strong";
}) {
  return (
    <Card className={cn(
      "min-w-0 border-slate-200 bg-white shadow-sm",
      size === "large" && "bg-gradient-to-br from-white to-slate-50",
      tone === "strong" && "border-slate-300 bg-gradient-to-br from-slate-950 to-slate-800 text-white shadow-slate-950/10",
    )}>
      <CardContent className={cn("min-w-0 p-5", size === "large" && "p-7")}>
        <p className={cn(
          "min-w-0 text-xs font-medium uppercase tracking-[0.18em] text-slate-500",
          tone === "strong" && "text-slate-300",
        )}>{label}</p>
        <p className={cn(
          "mt-3 min-w-0 max-w-full whitespace-nowrap break-normal text-[clamp(1.05rem,3vw,1.45rem)] font-semibold leading-tight tracking-tight text-slate-950",
          size === "large" && "text-[clamp(1.6rem,4vw,2.25rem)] tracking-[-0.04em]",
          tone === "strong" && "text-white",
        )}>
          {value}
        </p>
        <p className={cn(
          "mt-1 text-sm text-slate-500",
          size === "large" && "mt-2",
          tone === "strong" && "text-slate-300",
        )}>{hint}</p>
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
