"use client";

import { Card, CardContent } from "@/components/ui/card";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";

export function LoadingState({ label = "Loading data..." }: { label?: string }) {
  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <div>
          <LoadingSkeleton className="h-4 w-40" />
          <p className="mt-3 text-sm font-medium text-slate-500">{label}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <LoadingSkeleton className="h-20" />
          <LoadingSkeleton className="h-20" />
          <LoadingSkeleton className="h-20" />
        </div>
        <div className="space-y-2">
          <LoadingSkeleton className="h-10" />
          <LoadingSkeleton className="h-10" />
          <LoadingSkeleton className="h-10" />
        </div>
      </CardContent>
    </Card>
  );
}
