"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold leading-none text-slate-600 shadow-sm shadow-slate-950/[0.02]",
        className,
      )}
      {...props}
    />
  );
}
