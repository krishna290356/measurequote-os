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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-2xl rounded-2xl border bg-white shadow-2xl"
      >
        <div className="border-b p-6">
          <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-6">{children}</div>
        <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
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
