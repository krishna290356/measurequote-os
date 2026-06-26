"use client";

import type { FormEvent, ReactNode } from "react";

import { Button } from "@/components/ui/button";

type FormModalProps = {
  open: boolean;
  title: string;
  description: string;
  submitLabel: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
};

export function FormModal({
  open,
  title,
  description,
  submitLabel,
  isSubmitting = false,
  onClose,
  onSubmit,
  children,
}: FormModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20"
      >
        <div className="border-b border-slate-100 bg-gradient-to-br from-white to-slate-50 p-6">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-950">{title}</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">{description}</p>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-6">{children}</div>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
