"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { DataTable } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type Quotation,
  type QuotationLine,
  type QuotationStatus,
  type QuotationUpdatePayload,
  type QuotationWithLines,
} from "@/lib/quotation-api";
import { formatMoney, formatQuantity } from "@/lib/quotation-management";

const workflowSteps: Array<{
  label: string;
  status?: QuotationStatus;
  readOnly?: boolean;
}> = [
  { label: "Draft", status: "draft" },
  { label: "Sent", status: "sent" },
  { label: "Viewed", readOnly: true },
  { label: "Approved", status: "accepted" },
  { label: "Rejected", status: "rejected" },
  { label: "Expired", status: "expired" },
];

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function statusLabel(status: QuotationStatus) {
  return status === "accepted" ? "Approved" : status.charAt(0).toUpperCase() + status.slice(1);
}

function statusClassName(status: QuotationStatus) {
  const styles: Record<QuotationStatus, string> = {
    draft: "border-slate-200 bg-slate-50 text-slate-700",
    sent: "border-blue-200 bg-blue-50 text-blue-700",
    accepted: "border-emerald-200 bg-emerald-50 text-emerald-700",
    rejected: "border-red-200 bg-red-50 text-red-700",
    expired: "border-amber-200 bg-amber-50 text-amber-700",
  };
  return styles[status];
}

function latestQuotation(quotations: Quotation[]) {
  return [...quotations].sort((first, second) => {
    if (first.quotation_number !== second.quotation_number) {
      return first.quotation_number.localeCompare(second.quotation_number);
    }
    return second.version - first.version;
  })[0];
}

function QuotationSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-56 animate-pulse rounded-2xl bg-slate-100" />
      ))}
    </div>
  );
}

function buildUpdatePayload(form: HTMLFormElement): QuotationUpdatePayload {
  const formData = new FormData(form);
  const optionalText = (name: string) => {
    const text = String(formData.get(name) ?? "").trim();
    return text.length > 0 ? text : null;
  };
  const decimalText = (name: string) => {
    const text = String(formData.get(name) ?? "").trim();
    return text.length > 0 ? text : "0";
  };

  return {
    status: String(formData.get("status") ?? "draft") as QuotationStatus,
    discount_amount: decimalText("discount_amount"),
    tax_percent: decimalText("tax_percent"),
    terms: optionalText("terms"),
    notes: optionalText("notes"),
  };
}

export function ProjectQuotationsTab({
  quotations,
  quotationDetail,
  isLoadingDetails,
  onGenerate,
  onSelectQuotation,
  onUpdateQuotation,
  onDuplicateQuotation,
  onGeneratePdf,
  onOpenPdf,
  onDeleteQuotation,
}: {
  quotations: Quotation[];
  quotationDetail: QuotationWithLines | null;
  isLoadingDetails: boolean;
  onGenerate: () => void;
  onSelectQuotation: (quotation: Quotation) => void;
  onUpdateQuotation: (quotation: Quotation, payload: QuotationUpdatePayload) => void | Promise<void>;
  onDuplicateQuotation: (quotation: Quotation) => void | Promise<void>;
  onGeneratePdf: (quotation: Quotation) => void | Promise<void>;
  onOpenPdf: (quotation: Quotation) => void | Promise<void>;
  onDeleteQuotation: (quotation: Quotation) => void | Promise<void>;
}) {
  const latest = useMemo(() => latestQuotation(quotations), [quotations]);
  const [selectedQuotationId, setSelectedQuotationId] = useState("");
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null);

  useEffect(() => {
    setSelectedQuotationId((current) =>
      quotations.some((quotation) => quotation.id === current) ? current : latest?.id ?? "",
    );
  }, [latest?.id, quotations]);

  const selectedQuotation =
    quotations.find((quotation) => quotation.id === selectedQuotationId) ?? latest ?? null;

  const versionHistory = useMemo(
    () => [...quotations].sort((first, second) => second.version - first.version),
    [quotations],
  );

  function selectQuotation(quotation: Quotation) {
    setSelectedQuotationId(quotation.id);
    onSelectQuotation(quotation);
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingQuotation) return;
    await onUpdateQuotation(editingQuotation, buildUpdatePayload(event.currentTarget));
    setEditingQuotation(null);
  }

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm">
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Quotation Workspace</CardTitle>
            <CardDescription>Manage versions, statuses, notes, PDFs, and quotation handoff for this project.</CardDescription>
          </div>
          <Button onClick={onGenerate}>Generate Quotation</Button>
        </CardContent>
      </Card>

      {quotations.length === 0 ? (
        <EmptyState
          title="No quotations yet"
          description="Generate a quotation from the current BOQ to start version management."
          action="Generate quotation"
          onAction={onGenerate}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              {versionHistory.map((quotation) => {
                const isCurrentVersion = quotation.id === latest?.id;
                const isSelected = quotation.id === selectedQuotation?.id;
                return (
                  <Card
                    key={quotation.id}
                    className={[
                      "border-slate-200 shadow-sm transition",
                      isSelected ? "ring-2 ring-blue-500" : "hover:border-slate-300",
                      isCurrentVersion ? "bg-blue-50/30" : "bg-white",
                    ].join(" ")}
                  >
                    <CardHeader className="space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <CardTitle>{quotation.quotation_number}</CardTitle>
                          <CardDescription>Version {quotation.version}</CardDescription>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge className={statusClassName(quotation.status)}>{statusLabel(quotation.status)}</Badge>
                          {isCurrentVersion ? (
                            <Badge className="border-blue-200 bg-blue-50 text-blue-700">Current</Badge>
                          ) : null}
                        </div>
                      </div>
                      <div className="rounded-2xl border bg-white p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total amount</p>
                        <p className="mt-1 text-2xl font-semibold text-slate-950">{formatMoney(quotation.total)}</p>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-2 text-sm text-slate-600">
                        <div className="flex justify-between gap-3">
                          <span>Created date</span>
                          <span className="text-right text-slate-950">{formatDate(quotation.created_at)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span>Last updated</span>
                          <span className="text-right text-slate-950">{formatDate(quotation.updated_at)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span>PDF status</span>
                          <span className={quotation.pdf_url ? "text-emerald-700" : "text-amber-700"}>
                            {quotation.pdf_url ? "Ready" : "Pending"}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => selectQuotation(quotation)}>Switch</Button>
                        <Button size="sm" variant="outline" asChild><Link href={`/quotations/${quotation.id}`}>View</Link></Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingQuotation(quotation)}>Edit</Button>
                        <Button size="sm" variant="ghost" onClick={() => void onDuplicateQuotation(quotation)}>Duplicate</Button>
                        <Button size="sm" variant="ghost" onClick={() => void onGeneratePdf(quotation)}>Generate PDF</Button>
                        <Button size="sm" variant="ghost" disabled={!quotation.pdf_url} onClick={() => void onOpenPdf(quotation)}>Preview PDF</Button>
                        <Button size="sm" variant="ghost" disabled={!quotation.pdf_url} onClick={() => void onOpenPdf(quotation)}>Download PDF</Button>
                        <Button size="sm" variant="ghost" onClick={() => void onDeleteQuotation(quotation)}>Delete</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {isLoadingDetails ? <QuotationSkeleton /> : null}

            {quotationDetail ? (
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <CardTitle>{quotationDetail.quotation_number}</CardTitle>
                    <CardDescription>
                      Version {quotationDetail.version} · {statusLabel(quotationDetail.status)} · {quotationDetail.lines.length} line{quotationDetail.lines.length === 1 ? "" : "s"}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild><Link href={`/quotations/${quotationDetail.id}`}>View</Link></Button>
                    <Button variant="outline" onClick={() => setEditingQuotation(quotationDetail)}>Edit</Button>
                    <Button variant="outline" onClick={() => void onGeneratePdf(quotationDetail)}>Generate PDF</Button>
                    <Button disabled={!quotationDetail.pdf_url} onClick={() => void onOpenPdf(quotationDetail)}>Preview / Download</Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
                    <SummaryCard label="Subtotal" value={formatMoney(quotationDetail.subtotal)} hint="Before discount" />
                    <SummaryCard label="Discount" value={formatMoney(quotationDetail.discount_amount)} hint="Header discount" />
                    <SummaryCard label="Tax" value={formatMoney(quotationDetail.tax_amount)} hint={`${quotationDetail.tax_percent}%`} />
                    <SummaryCard label="Grand total" value={formatMoney(quotationDetail.total)} hint="Client value" tone="strong" />
                  </div>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border bg-slate-50 p-4">
                      <p className="text-sm font-semibold text-slate-950">Client-visible notes</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{quotationDetail.terms || "No client-visible notes added."}</p>
                    </div>
                    <div className="rounded-2xl border bg-slate-50 p-4">
                      <p className="text-sm font-semibold text-slate-950">Internal notes</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{quotationDetail.notes || "No internal notes added."}</p>
                    </div>
                  </div>
                  <DataTable
                    columns={[
                      { header: "Description", cell: (line: QuotationLine) => line.description },
                      { header: "Quantity", className: "text-right", cell: (line: QuotationLine) => formatQuantity(line.quantity) },
                      { header: "Unit", cell: (line: QuotationLine) => line.unit },
                      { header: "Rate", className: "text-right", cell: (line: QuotationLine) => formatMoney(line.rate) },
                      { header: "Amount", className: "text-right font-semibold", cell: (line: QuotationLine) => formatMoney(line.amount) },
                    ]}
                    data={quotationDetail.lines}
                    getRowKey={(line) => line.id}
                  />
                </CardContent>
              </Card>
            ) : null}
          </div>

          <aside className="space-y-4 xl:sticky xl:top-6">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle>Version history</CardTitle>
                <CardDescription>Backend restore is unavailable, so prior versions are read-only.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {versionHistory.map((quotation) => (
                  <button
                    key={quotation.id}
                    type="button"
                    onClick={() => selectQuotation(quotation)}
                    className={[
                      "w-full rounded-xl border p-3 text-left transition",
                      quotation.id === selectedQuotation?.id ? "border-blue-300 bg-blue-50" : "bg-white hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-slate-950">Version {quotation.version}</span>
                      {quotation.id === latest?.id ? <span className="text-xs text-blue-700">Current</span> : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{formatDate(quotation.created_at)}</p>
                  </button>
                ))}
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle>Status workflow</CardTitle>
                <CardDescription>Viewed is read-only until backend support exists.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {workflowSteps.map((step) => {
                  const isActive = selectedQuotation?.status === step.status;
                  return (
                    <div key={step.label} className="flex items-center justify-between rounded-xl border bg-white p-3">
                      <span className={isActive ? "font-semibold text-slate-950" : "text-sm text-slate-600"}>{step.label}</span>
                      <span className={isActive ? "text-sm text-emerald-700" : "text-xs text-slate-400"}>
                        {isActive ? "Active" : step.readOnly ? "Read-only" : "Available"}
                      </span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </aside>
        </div>
      )}

      {editingQuotation ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <form onSubmit={handleEditSubmit} className="w-full max-w-3xl overflow-hidden rounded-2xl border bg-white shadow-2xl">
            <div className="border-b p-6">
              <h2 className="text-lg font-semibold text-slate-950">Edit quotation</h2>
              <p className="mt-1 text-sm text-slate-500">
                Update status, client-visible notes, internal notes, discount, and tax.
              </p>
            </div>
            <div className="grid gap-4 p-6 md:grid-cols-2">
              <SelectField label="Status" name="status" defaultValue={editingQuotation.status}>
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option disabled>Viewed - read-only</option>
                <option value="accepted">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="expired">Expired</option>
              </SelectField>
              <TextField label="Discount amount" name="discount_amount" type="number" min="0" step="0.01" defaultValue={editingQuotation.discount_amount} />
              <TextField label="Tax percent" name="tax_percent" type="number" min="0" step="0.001" defaultValue={editingQuotation.tax_percent} />
              <div />
              <div className="md:col-span-2">
                <TextareaField label="Client-visible notes" name="terms" defaultValue={editingQuotation.terms ?? ""} />
              </div>
              <div className="md:col-span-2">
                <TextareaField label="Internal notes" name="notes" defaultValue={editingQuotation.notes ?? ""} />
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
              <Button type="button" variant="outline" onClick={() => setEditingQuotation(null)}>Cancel</Button>
              <Button type="submit">Save quotation</Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
