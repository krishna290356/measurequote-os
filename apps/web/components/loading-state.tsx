"use client";

import { Card, CardContent } from "@/components/ui/card";

export function LoadingState({ label = "Loading data..." }: { label?: string }) {
  return (
    <Card>
      <CardContent className="space-y-3 p-6">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
        <div className="h-10 animate-pulse rounded bg-slate-100" />
        <div className="h-10 animate-pulse rounded bg-slate-100" />
        <p className="text-sm text-slate-500">{label}</p>
      </CardContent>
    </Card>
  );
}
