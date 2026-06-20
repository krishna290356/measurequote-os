"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getErrorMessage } from "@/lib/api";

type EmptyStateProps = {
  title: string;
  description: string;
  action: string;
  onAction?: () => unknown | Promise<unknown>;
};

function runAction(action?: () => unknown | Promise<unknown>) {
  if (!action) {
    return;
  }

  try {
    void Promise.resolve(action()).catch((error: unknown) => {
      console.error(getErrorMessage(error));
    });
  } catch (error) {
    console.error(getErrorMessage(error));
  }
}

export function EmptyState({ title, description, action, onAction }: EmptyStateProps) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-14 text-center">
        <div className="mb-4 h-12 w-12 rounded-full bg-slate-100" />
        <h3 className="text-base font-semibold text-slate-950">{title}</h3>
        <p className="mt-2 max-w-md text-sm text-slate-500">{description}</p>
        <Button className="mt-5" variant="outline" onClick={() => runAction(onAction)}>
          {action}
        </Button>
      </CardContent>
    </Card>
  );
}
