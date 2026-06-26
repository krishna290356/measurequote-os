"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import { useCompany } from "@/components/company-provider";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormModal } from "@/components/form-modal";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { uploadCompanyLogo } from "@/lib/company-assets";
import { masterDataApi, type Company, type CompanyPayload, type UnitSystem } from "@/lib/master-data-api";

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export default function SettingsPage() {
  const {
    companies,
    selectedCompany,
    selectedCompanyId,
    isLoading,
    error,
    selectCompany,
    refreshCompanies,
  } = useCompany();
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (logoPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  function resetLogoState(company: Company | null = null) {
    if (logoPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoFile(null);
    setLogoPreviewUrl(company?.logo_url ?? null);
  }

  function openCreateModal() {
    resetLogoState(null);
    setEditingCompany(null);
    setModalMode("create");
  }

  function openEditModal(company: Company) {
    resetLogoState(company);
    setEditingCompany(company);
    setModalMode("edit");
  }

  function closeModal() {
    resetLogoState(null);
    setModalMode(null);
    setEditingCompany(null);
  }

  function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setLogoFile(file);

    if (logoPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }

    setLogoPreviewUrl(file ? URL.createObjectURL(file) : editingCompany?.logo_url ?? null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: CompanyPayload = {
      name: String(formData.get("name") ?? "").trim(),
      legal_name: optionalValue(formData.get("legal_name")),
      email: optionalValue(formData.get("email")),
      phone: optionalValue(formData.get("phone")),
      address: optionalValue(formData.get("address")),
      tax_label: optionalValue(formData.get("tax_label")),
      logo_url: optionalValue(formData.get("logo_url")),
      default_unit_system: String(formData.get("default_unit_system") ?? "metric") as UnitSystem,
      currency_code: String(formData.get("currency_code") ?? "INR").trim() || "INR",
    };

    setIsSubmitting(true);
    setFormError(null);
    try {
      let savedCompany =
        modalMode === "edit" && editingCompany
          ? await masterDataApi.companies.update(editingCompany.id, payload)
          : await masterDataApi.companies.create(payload);

      if (logoFile) {
        const logoUrl = await uploadCompanyLogo(savedCompany.id, logoFile);
        savedCompany = await masterDataApi.companies.update(savedCompany.id, { logo_url: logoUrl });
      }

      await refreshCompanies();
      selectCompany(savedCompany.id);
      closeModal();
    } catch (caughtError) {
      setFormError(caughtError instanceof Error ? caughtError.message : "Unable to save company.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const columns: DataTableColumn<Company>[] = [
    {
      header: "Company",
      cell: (company) => (
        <div className="flex items-center gap-3">
          {company.logo_url ? (
            <img
              src={company.logo_url}
              alt={`${company.name} logo`}
              className="h-10 w-10 rounded-lg border bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border bg-slate-100 text-xs font-semibold text-slate-500">
              {company.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-medium text-slate-950">{company.name}</p>
            <p className="text-sm text-slate-500">{company.legal_name ?? "No legal name"}</p>
          </div>
        </div>
      ),
    },
    { header: "Email", cell: (company) => company.email ?? "-" },
    { header: "Unit system", cell: (company) => company.default_unit_system },
    { header: "Currency", cell: (company) => company.currency_code },
    {
      header: "Actions",
      className: "text-right",
      cell: (company) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => openEditModal(company)}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={() => selectCompany(company.id)}>
            Select
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Company setup"
        description="Create and update company records using the FastAPI companies API."
        action="New company"
        onAction={openCreateModal}
      />

      {error ? <ErrorState message={error} onRetry={refreshCompanies} /> : null}
      {formError ? <ErrorState message={formError} /> : null}
      {isLoading ? <LoadingState label="Loading companies..." /> : null}
      {!isLoading && companies.length === 0 ? (
        <EmptyState
          title="No companies yet"
          description="Create a company workspace before adding clients, projects, and rooms."
          action="New company"
          onAction={openCreateModal}
        />
      ) : null}
      {!isLoading && companies.length > 0 ? (
        <DataTable columns={columns} data={companies} getRowKey={(company) => company.id} />
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Selected company</CardTitle>
            <CardDescription>The selected company scopes client, project, and room calls.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-4">
              {selectedCompany?.logo_url ? (
                <img
                  src={selectedCompany.logo_url}
                  alt={`${selectedCompany.name} logo`}
                  className="h-16 w-16 rounded-xl border bg-white object-contain p-2"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-xl border bg-slate-100 text-sm font-semibold text-slate-500">
                  {selectedCompany?.name.slice(0, 2).toUpperCase() ?? "MQ"}
                </div>
              )}
              <div>
                <p className="font-medium text-slate-950">
                  {selectedCompany?.name ?? "No company selected"}
                </p>
                <p className="text-slate-500">
                  {selectedCompany?.logo_url ? "Logo ready for quotation PDFs" : "No logo uploaded"}
                </p>
              </div>
            </div>
            <p className="text-slate-500">{selectedCompany?.address ?? "No address saved"}</p>
            <p className="text-slate-500">{selectedCompany?.email ?? "No email saved"}</p>
            {selectedCompany ? (
              <Button variant="outline" onClick={() => openEditModal(selectedCompany)}>
                Edit selected company
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Measurement defaults</CardTitle>
            <CardDescription>Company-level defaults remain editable per measurement row.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Unit system</p>
              <p className="mt-1 text-sm text-slate-500">
                {selectedCompany?.default_unit_system ?? "Not selected"}
              </p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Currency</p>
              <p className="mt-1 text-sm text-slate-500">
                {selectedCompany?.currency_code ?? "Not selected"}
              </p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Tax label</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.tax_label ?? "Not set"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">PDF style</p>
              <p className="mt-1 text-sm text-slate-500">Backend generated</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <FormModal
        open={modalMode !== null}
        title={modalMode === "edit" ? "Edit company" : "Create company"}
        description="Company details are used across clients, projects, quotations, and PDFs."
        submitLabel={modalMode === "edit" ? "Save changes" : "Create company"}
        isSubmitting={isSubmitting}
        onClose={closeModal}
        onSubmit={handleSubmit}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Company name" name="name" required defaultValue={editingCompany?.name ?? ""} />
          <TextField
            label="Legal name"
            name="legal_name"
            defaultValue={editingCompany?.legal_name ?? ""}
          />
          <TextField label="Email" name="email" type="email" defaultValue={editingCompany?.email ?? ""} />
          <TextField label="Phone" name="phone" defaultValue={editingCompany?.phone ?? ""} />
          <TextField label="Tax label" name="tax_label" defaultValue={editingCompany?.tax_label ?? ""} />
          <TextField
            label="Currency code"
            name="currency_code"
            maxLength={3}
            defaultValue={editingCompany?.currency_code ?? "INR"}
          />
          <SelectField
            label="Default unit system"
            name="default_unit_system"
            defaultValue={editingCompany?.default_unit_system ?? "metric"}
          >
            <option value="metric">metric</option>
            <option value="imperial">imperial</option>
          </SelectField>
          <TextField label="Logo URL" name="logo_url" defaultValue={editingCompany?.logo_url ?? ""} />
          <div className="space-y-2 md:col-span-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Upload logo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] file:mr-4 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              />
            </label>
            <div className="flex items-center gap-4 rounded-lg border bg-slate-50 p-4">
              {logoPreviewUrl ? (
                <img
                  src={logoPreviewUrl}
                  alt="Company logo preview"
                  className="h-20 w-28 rounded-lg border bg-white object-contain p-2"
                />
              ) : (
                <div className="flex h-20 w-28 items-center justify-center rounded-lg border border-dashed bg-white text-xs font-medium text-slate-400">
                  No logo
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-slate-950">Logo preview</p>
                <p className="mt-1 text-sm text-slate-500">
                  Uploads to Supabase Storage bucket company-assets and saves the public URL.
                </p>
              </div>
            </div>
          </div>
          <div className="md:col-span-2">
            <TextareaField label="Address" name="address" defaultValue={editingCompany?.address ?? ""} />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
