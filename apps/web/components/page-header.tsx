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
    <div className="mb-6 flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-soft md:flex-row md:items-end md:p-6">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950 md:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
      </div>
      {action ? <Button className="w-full md:w-auto" onClick={() => runAction(onAction)}>{action}</Button> : null}
    </div>
  );
}
