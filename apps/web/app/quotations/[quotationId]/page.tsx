"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { useCompany } from "@/components/company-provider";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormModal } from "@/components/form-modal";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { masterDataApi, type Client, type Project } from "@/lib/master-data-api";
import {
  formatDate,
  formatMoney,
  formatQuantity,
  formatStatus,
} from "@/lib/quotation-management";
import {
  quotationApi,
  quotationStatuses,
  type QuotationLine,
  type QuotationStatus,
  type QuotationUpdatePayload,
  type QuotationWithLines,
} from "@/lib/quotation-api";

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

function decimalValue(value: FormDataEntryValue | null, fallback = "0") {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
}

function statusClassName(status: string) {
  const styles: Record<string, string> = {
    draft: "border-slate-200 bg-slate-50 text-slate-700",
    sent: "border-blue-200 bg-blue-50 text-blue-700",
    accepted: "border-emerald-200 bg-emerald-50 text-emerald-700",
    rejected: "border-red-200 bg-red-50 text-red-700",
    expired: "border-amber-200 bg-amber-50 text-amber-700",
  };
  return styles[status] ?? styles.draft;
}

function QuotationUpdateFields({ quotation }: { quotation: QuotationWithLines | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <SelectField label="Status" name="status" defaultValue={quotation?.status ?? "draft"}>
        {quotationStatuses.map((status) => (
          <option key={status} value={status}>
            {formatStatus(status)}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Discount amount"
        name="discount_amount"
        type="number"
        min="0"
        step="0.01"
        defaultValue={quotation?.discount_amount ?? "0"}
      />
      <TextField
        label="Tax percent"
        name="tax_percent"
        type="number"
        min="0"
        step="0.001"
        defaultValue={quotation?.tax_percent ?? "0"}
      />
      <div />
      <div className="md:col-span-2">
        <TextareaField label="Terms" name="terms" defaultValue={quotation?.terms ?? ""} />
      </div>
      <div className="md:col-span-2">
        <TextareaField label="Notes" name="notes" defaultValue={quotation?.notes ?? ""} />
      </div>
    </div>
  );
}

function MoneyRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border-b py-2 last:border-b-0">
      <span className={strong ? "min-w-0 text-sm font-semibold text-slate-950" : "min-w-0 text-sm text-slate-500"}>
        {label}
      </span>
      <span className={strong ? "shrink-0 whitespace-nowrap break-normal text-right text-[0.95rem] font-bold text-slate-950" : "shrink-0 whitespace-nowrap break-normal text-right text-sm font-semibold text-slate-950"}>
        {value}
      </span>
    </div>
  );
}

export default function QuotationDetailPage() {
  const params = useParams<{ quotationId: string }>();
  const quotationId = params.quotationId;
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [quotation, setQuotation] = useState<QuotationWithLines | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPdfBusy, setIsPdfBusy] = useState(false);
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const lineTotals = useMemo(() => {
    return (quotation?.lines ?? []).reduce(
      (summary, line) => ({
        quantity: summary.quantity + (Number(line.quantity) || 0),
        amount: summary.amount + (Number(line.amount) || 0),
      }),
      { quantity: 0, amount: 0 },
    );
  }, [quotation]);

  async function loadQuotationDetail() {
    if (!selectedCompanyId || !quotationId) {
      setQuotation(null);
      setProject(null);
      setClient(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [detail, projects, clients] = await Promise.all([
        quotationApi.get(selectedCompanyId, quotationId),
        masterDataApi.projects.list(selectedCompanyId),
        masterDataApi.clients.list(selectedCompanyId),
      ]);
      const matchedProject = projects.find((item) => item.id === detail.project_id) ?? null;
      const matchedClient = matchedProject
        ? clients.find((item) => item.id === matchedProject.client_id) ?? null
        : null;
      setQuotation(detail);
      setProject(matchedProject);
      setClient(matchedClient);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load quotation.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadQuotationDetail();
  }, [selectedCompanyId, quotationId]);

  function updatePayloadFromForm(form: HTMLFormElement): QuotationUpdatePayload {
    const formData = new FormData(form);
    return {
      status: String(formData.get("status") ?? "draft") as QuotationStatus,
      discount_amount: decimalValue(formData.get("discount_amount"), "0"),
      tax_percent: decimalValue(formData.get("tax_percent"), "0"),
      terms: optionalValue(formData.get("terms")),
      notes: optionalValue(formData.get("notes")),
    };
  }

  async function handleUpdateQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !quotation) {
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const updated = await quotationApi.update(
        selectedCompanyId,
        quotation.id,
        updatePayloadFromForm(event.currentTarget),
      );
      setIsUpdateOpen(false);
      setSuccessMessage(`Updated quotation ${updated.quotation_number}.`);
      await loadQuotationDetail();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to update quotation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function generatePdf() {
    if (!selectedCompanyId || !quotation) {
      return;
    }

    setIsPdfBusy(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const updated = await quotationApi.generatePdf(selectedCompanyId, quotation.project_id, quotation.id);
      setQuotation((current) => (current ? { ...current, ...updated } : current));
      setSuccessMessage(`Generated PDF for ${quotation.quotation_number}.`);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to generate PDF.");
    } finally {
      setIsPdfBusy(false);
    }
  }

  async function openPdf() {
    if (!selectedCompanyId || !quotation) {
      return;
    }

    setIsPdfBusy(true);
    setError(null);
    try {
      await quotationApi.openPdf(selectedCompanyId, quotation.project_id, quotation.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to open PDF.");
    } finally {
      setIsPdfBusy(false);
    }
  }

  const lineColumns: DataTableColumn<QuotationLine>[] = [
    {
      header: "Description",
      cell: (line) => (
        <div>
          <p className="font-medium text-slate-950">{line.description}</p>
          <p className="text-xs text-slate-500">{line.boq_item_id ? "Linked BOQ line" : "Manual line"}</p>
        </div>
      ),
    },
    { header: "Quantity", className: "text-right", cell: (line) => formatQuantity(line.quantity) },
    { header: "Unit", cell: (line) => line.unit },
    { header: "Rate", className: "text-right", cell: (line) => formatMoney(line.rate) },
    { header: "Amount", className: "text-right font-semibold", cell: (line) => formatMoney(line.amount) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quotation details"
        title={quotation?.quotation_number ?? "Quotation"}
        description="Review client, project, line items, totals, terms, notes, and PDF actions."
      />

      <Button variant="outline" size="sm" asChild>
        <Link href="/quotations">Back to quotations</Link>
      </Button>

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={loadQuotationDetail} /> : null}
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-4 text-sm font-medium text-emerald-800">
            {successMessage}
          </CardContent>
        </Card>
      ) : null}
      {isCompanyLoading || isLoading ? <LoadingState label="Loading quotation details..." /> : null}
      {!isLoading && !quotation ? (
        <EmptyState
          title="Quotation not found"
          description="Select a quotation from the management list to view details."
          action="Back to quotations"
        />
      ) : null}

      {quotation ? (
        <>
          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <CardTitle>{quotation.quotation_number}</CardTitle>
                  <CardDescription>
                    Version {quotation.version} - Created {formatDate(quotation.created_at)}
                  </CardDescription>
                </div>
                <Badge className={statusClassName(quotation.status)}>
                  {formatStatus(quotation.status)}
                </Badge>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Client</p>
                  <p className="mt-2 font-semibold text-slate-950">{client?.name ?? "-"}</p>
                  <p className="mt-1 text-sm text-slate-500">{client?.phone ?? "No phone"}</p>
                  <p className="text-sm text-slate-500">{client?.email ?? "No email"}</p>
                </div>
                <div className="rounded-xl border bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Project</p>
                  <p className="mt-2 font-semibold text-slate-950">{project?.name ?? "-"}</p>
                  <p className="mt-1 text-sm text-slate-500">{project?.project_type ?? "No type"}</p>
                  <p className="text-sm text-slate-500">{project?.site_address ?? "No site address"}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Actions</CardTitle>
                <CardDescription>Update quotation header or manage the latest PDF.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <Button variant="outline" onClick={() => setIsUpdateOpen(true)}>
                  Update
                </Button>
                <Button
                  disabled={isPdfBusy}
                  onClick={() => {
                    void generatePdf();
                  }}
                >
                  {isPdfBusy ? "Generating..." : "Generate PDF"}
                </Button>
                <Button
                  variant="outline"
                  disabled={!quotation.pdf_url || isPdfBusy}
                  onClick={() => {
                    void openPdf();
                  }}
                >
                  Preview
                </Button>
                <Button
                  variant="outline"
                  disabled={!quotation.pdf_url || isPdfBusy}
                  onClick={() => {
                    void openPdf();
                  }}
                >
                  Download
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
            <Card>
              <CardHeader>
                <CardTitle>Line items</CardTitle>
                <CardDescription>
                  {quotation.lines.length} line{quotation.lines.length === 1 ? "" : "s"} copied from BOQ.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {quotation.lines.length === 0 ? (
                  <EmptyState
                    title="No line items"
                    description="Generate quotation lines from BOQ before sending the quote."
                    action="Back to quotations"
                  />
                ) : (
                  <DataTable
                    columns={lineColumns}
                    data={quotation.lines}
                    getRowKey={(line) => line.id}
                  />
                )}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Totals</CardTitle>
                  <CardDescription>Quotation totals based on the selected line items.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1">
                  <MoneyRow label="Line quantity" value={formatQuantity(lineTotals.quantity)} />
                  <MoneyRow label="Line amount" value={formatMoney(lineTotals.amount)} />
                  <MoneyRow label="Subtotal" value={formatMoney(quotation.subtotal)} />
                  <MoneyRow label="Discount" value={formatMoney(quotation.discount_amount)} />
                  <MoneyRow
                    label={`Tax (${quotation.tax_percent}%)`}
                    value={formatMoney(quotation.tax_amount)}
                  />
                  <MoneyRow label="Grand total" value={formatMoney(quotation.total)} strong />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Terms</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm text-slate-600">
                    {quotation.terms ?? "No terms saved."}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm text-slate-600">
                    {quotation.notes ?? "No notes saved."}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      ) : null}

      <FormModal
        open={isUpdateOpen}
        title="Update quotation"
        description="Changing discount or tax updates the quotation totals."
        submitLabel="Save quotation"
        isSubmitting={isSubmitting}
        onClose={() => setIsUpdateOpen(false)}
        onSubmit={handleUpdateQuotation}
      >
        <QuotationUpdateFields quotation={quotation} />
      </FormModal>
    </div>
  );
}
