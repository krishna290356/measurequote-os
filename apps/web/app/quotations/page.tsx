"use client";

import Link from "next/link";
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
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { type Project } from "@/lib/master-data-api";
import {
  formatDate,
  formatMoney,
  formatStatus,
  loadQuotationReferenceData,
  type ManagedQuotation,
} from "@/lib/quotation-management";
import {
  quotationApi,
  quotationStatuses,
  type QuotationGeneratePayload,
  type QuotationStatus,
  type QuotationUpdatePayload,
} from "@/lib/quotation-api";

const pageSize = 10;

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

function QuotationUpdateFields({ quotation }: { quotation: ManagedQuotation | null }) {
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

function QuotationGenerateFields({ projects }: { projects: Project[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <SelectField label="Project" name="project_id" required>
        <option value="">Select project</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Discount amount"
        name="discount_amount"
        type="number"
        min="0"
        step="0.01"
        defaultValue="0"
      />
      <TextField
        label="Tax percent"
        name="tax_percent"
        type="number"
        min="0"
        step="0.001"
        defaultValue="0"
      />
      <div />
      <div className="md:col-span-2">
        <TextareaField label="Terms" name="terms" placeholder="Quotation terms, validity, exclusions..." />
      </div>
      <div className="md:col-span-2">
        <TextareaField label="Notes" name="notes" placeholder="Internal or client-facing notes..." />
      </div>
    </div>
  );
}

function QuotationSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="grid gap-3 md:grid-cols-7">
            {Array.from({ length: 7 }).map((__, cellIndex) => (
              <LoadingSkeleton key={cellIndex} className="h-9 rounded-xl" />
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function QuotationsPage() {
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [projects, setProjects] = useState<Project[]>([]);
  const [quotations, setQuotations] = useState<ManagedQuotation[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | "all">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingQuotation, setEditingQuotation] = useState<ManagedQuotation | null>(null);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyQuotationId, setBusyQuotationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function loadQuotations() {
    if (!selectedCompanyId) {
      setProjects([]);
      setQuotations([]);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await loadQuotationReferenceData(selectedCompanyId);
      setProjects(data.projects);
      setQuotations(data.quotations);
      setCurrentPage(1);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load quotations.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadQuotations();
  }, [selectedCompanyId]);

  const filteredQuotations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return quotations.filter((quotation) => {
      const matchesStatus = statusFilter === "all" || quotation.status === statusFilter;
      const searchable = [
        quotation.quotation_number,
        quotation.client?.name,
        quotation.project?.name,
        quotation.status,
        quotation.total,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!normalizedSearch || searchable.includes(normalizedSearch));
    });
  }, [quotations, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredQuotations.length / pageSize));
  const paginatedQuotations = filteredQuotations.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  function generatePayloadFromForm(form: HTMLFormElement): QuotationGeneratePayload {
    const formData = new FormData(form);
    return {
      discount_amount: decimalValue(formData.get("discount_amount"), "0"),
      tax_percent: decimalValue(formData.get("tax_percent"), "0"),
      terms: optionalValue(formData.get("terms")),
      notes: optionalValue(formData.get("notes")),
    };
  }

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

  async function handleGenerateQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId) {
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const projectId = String(formData.get("project_id") ?? "");
    if (!projectId) {
      setError("Select a project before generating a quotation.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const generated = await quotationApi.generate(
        selectedCompanyId,
        projectId,
        generatePayloadFromForm(form),
      );
      setIsGenerateOpen(false);
      setSuccessMessage(`Generated quotation ${generated.quotation_number}.`);
      await loadQuotations();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to generate quotation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdateQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !editingQuotation) {
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const updated = await quotationApi.update(
        selectedCompanyId,
        editingQuotation.id,
        updatePayloadFromForm(event.currentTarget),
      );
      setEditingQuotation(null);
      setSuccessMessage(`Updated quotation ${updated.quotation_number}.`);
      await loadQuotations();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to update quotation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function generatePdf(quotation: ManagedQuotation) {
    if (!selectedCompanyId || !quotation.project_id) {
      return;
    }

    setBusyQuotationId(quotation.id);
    setError(null);
    setSuccessMessage(null);
    try {
      const updated = await quotationApi.generatePdf(selectedCompanyId, quotation.project_id, quotation.id);
      setQuotations((current) =>
        current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      setEditingQuotation((current) =>
        current?.id === updated.id ? { ...current, ...updated } : current,
      );
      setSuccessMessage(`Generated PDF for ${quotation.quotation_number}.`);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to generate PDF.");
    } finally {
      setBusyQuotationId(null);
    }
  }

  async function openPdf(quotation: ManagedQuotation) {
    if (!selectedCompanyId || !quotation.project_id) {
      return;
    }

    setBusyQuotationId(quotation.id);
    setError(null);
    try {
      await quotationApi.openPdf(selectedCompanyId, quotation.project_id, quotation.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to open PDF.");
    } finally {
      setBusyQuotationId(null);
    }
  }

  async function duplicateQuotation(quotation: ManagedQuotation) {
    if (!selectedCompanyId || !quotation.project_id) {
      return;
    }

    setBusyQuotationId(quotation.id);
    setError(null);
    setSuccessMessage(null);
    try {
      const duplicate = await quotationApi.generate(selectedCompanyId, quotation.project_id, {
        discount_amount: quotation.discount_amount,
        tax_percent: quotation.tax_percent,
        terms: quotation.terms,
        notes: quotation.notes,
      });
      setSuccessMessage(`Duplicated as ${duplicate.quotation_number} version ${duplicate.version}.`);
      await loadQuotations();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to duplicate quotation.");
    } finally {
      setBusyQuotationId(null);
    }
  }

  async function deleteQuotation(quotation: ManagedQuotation) {
    if (!selectedCompanyId || !window.confirm(`Delete ${quotation.quotation_number}?`)) {
      return;
    }

    setBusyQuotationId(quotation.id);
    setError(null);
    setSuccessMessage(null);
    try {
      await quotationApi.delete(selectedCompanyId, quotation.id);
      setSuccessMessage(`Deleted quotation ${quotation.quotation_number}.`);
      await loadQuotations();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete quotation.");
    } finally {
      setBusyQuotationId(null);
    }
  }

  const columns: DataTableColumn<ManagedQuotation>[] = [
    {
      header: "Quotation Number",
      cell: (quotation) => (
        <div>
          <Link className="font-medium text-slate-950 hover:text-slate-700" href={`/quotations/${quotation.id}`}>
            {quotation.quotation_number}
          </Link>
          <p className="text-xs text-slate-500">Created {formatDate(quotation.created_at)}</p>
        </div>
      ),
    },
    { header: "Client", cell: (quotation) => quotation.client?.name ?? "-" },
    { header: "Project", cell: (quotation) => quotation.project?.name ?? "-" },
    {
      header: "Status",
      cell: (quotation) => (
        <Badge className={statusClassName(quotation.status)}>{formatStatus(quotation.status)}</Badge>
      ),
    },
    { header: "Version", className: "text-right", cell: (quotation) => quotation.version },
    { header: "Total", className: "text-right font-semibold", cell: (quotation) => formatMoney(quotation.total) },
    { header: "Date", cell: (quotation) => formatDate(quotation.created_at) },
    {
      header: "Actions",
      className: "text-right",
      cell: (quotation) => {
        const isBusy = busyQuotationId === quotation.id;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/quotations/${quotation.id}`}>View</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditingQuotation(quotation)}>
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                void generatePdf(quotation);
              }}
            >
              Generate PDF
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!quotation.pdf_url || isBusy}
              onClick={() => {
                void openPdf(quotation);
              }}
            >
              Preview
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!quotation.pdf_url || isBusy}
              onClick={() => {
                void openPdf(quotation);
              }}
            >
              Download
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                void duplicateQuotation(quotation);
              }}
            >
              Duplicate
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                void deleteQuotation(quotation);
              }}
            >
              Delete
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quotations"
        title="Quotation management"
        description="Search, filter, manage versions, generate PDFs, and open quotation details."
        action="Generate Quotation"
        onAction={() => setIsGenerateOpen(true)}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={loadQuotations} /> : null}
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-4 text-sm font-medium text-emerald-800">
            {successMessage}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Find quotations</CardTitle>
          <CardDescription>Filter by quotation number, client, project, or status.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-[1fr_220px]">
          <TextField
            label="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search quotation, client, project..."
          />
          <SelectField
            label="Status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as QuotationStatus | "all")}
          >
            <option value="all">All statuses</option>
            {quotationStatuses.map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </SelectField>
        </CardContent>
      </Card>

      {isCompanyLoading || isLoading ? <QuotationSkeleton /> : null}
      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or create a company before managing quotations."
          action="Open settings"
        />
      ) : null}
      {!isLoading && selectedCompanyId && quotations.length === 0 ? (
        <EmptyState
          title="No quotations yet"
          description="Generate a quotation from a project BOQ to start managing versions and PDFs."
          action="Generate Quotation"
          onAction={() => setIsGenerateOpen(true)}
        />
      ) : null}
      {!isLoading && quotations.length > 0 && filteredQuotations.length === 0 ? (
        <EmptyState
          title="No matching quotations"
          description="Clear search or status filters to see more quotation records."
          action="Clear filters"
          onAction={() => {
            setSearch("");
            setStatusFilter("all");
          }}
        />
      ) : null}
      {!isLoading && paginatedQuotations.length > 0 ? (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={paginatedQuotations}
            getRowKey={(quotation) => quotation.id}
          />
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Showing {(currentPage - 1) * pageSize + 1}-
                {Math.min(currentPage * pageSize, filteredQuotations.length)} of{" "}
                {filteredQuotations.length} quotations
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                >
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <FormModal
        open={isGenerateOpen}
        title="Generate quotation from BOQ"
        description="Creates a new quotation version from the selected project's current BOQ items."
        submitLabel="Generate quotation"
        isSubmitting={isSubmitting}
        onClose={() => setIsGenerateOpen(false)}
        onSubmit={handleGenerateQuotation}
      >
        <QuotationGenerateFields projects={projects} />
      </FormModal>

      <FormModal
        open={editingQuotation !== null}
        title="Edit quotation"
        description="Update quotation status, notes, discount, and tax values."
        submitLabel="Save quotation"
        isSubmitting={isSubmitting}
        onClose={() => setEditingQuotation(null)}
        onSubmit={handleUpdateQuotation}
      >
        <QuotationUpdateFields quotation={editingQuotation} />
      </FormModal>
    </div>
  );
}
