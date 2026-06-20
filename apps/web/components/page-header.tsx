"use client";

import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/api";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
  action?: string;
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

export function PageHeader({ eyebrow, title, description, action, onAction }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 md:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">{description}</p>
      </div>
      {action ? <Button onClick={() => runAction(onAction)}>{action}</Button> : null}
    </div>
  );
}
