"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getErrorMessage } from "@/lib/api";

type ErrorStateProps = {
  title?: string;
  message: string;
  actionLabel?: string;
  onRetry?: () => unknown | Promise<unknown>;
};

function runRetry(onRetry?: () => unknown | Promise<unknown>) {
  if (!onRetry) {
    return;
  }

  try {
    void Promise.resolve(onRetry()).catch((error: unknown) => {
      console.error(getErrorMessage(error));
    });
  } catch (error) {
    console.error(getErrorMessage(error));
  }
}

export function ErrorState({
  title = "Something went wrong",
  message,
  actionLabel = "Try again",
  onRetry,
}: ErrorStateProps) {
  return (
    <Card className="border-red-100 bg-red-50/70 shadow-red-950/[0.02]">
      <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-red-100 bg-white">
            <AlertTriangle className="h-5 w-5 text-red-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-red-950">{title}</h3>
            <p className="mt-1 text-sm text-red-700">{message}</p>
          </div>
        </div>
        {onRetry ? (
          <Button variant="outline" onClick={() => runRetry(onRetry)}>
            {actionLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
