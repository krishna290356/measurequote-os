"use client";

import { Inbox } from "lucide-react";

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
    <Card className="border-dashed border-slate-300 bg-gradient-to-br from-white to-slate-50">
      <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
          <Inbox className="h-5 w-5 text-slate-400" />
        </div>
        <h3 className="text-base font-semibold tracking-[-0.01em] text-slate-950">{title}</h3>
        <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">{description}</p>
        <Button className="mt-5" variant="outline" onClick={() => runAction(onAction)}>
          {action}
        </Button>
      </CardContent>
    </Card>
  );
}
