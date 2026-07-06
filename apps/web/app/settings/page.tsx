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
import { Input } from "@/components/ui/input";
import { companyAssetPublicUrl, uploadCompanyLogo, uploadCompanySeal, uploadCompanyUpiQr } from "@/lib/company-assets";
import { masterDataApi, type Company, type CompanyPayload, type UnitSystem } from "@/lib/master-data-api";
import { updateCurrentUserPassword } from "@/lib/supabase-auth";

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
    upsertCompany,
    refreshCompanies,
  } = useCompany();
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [sealFile, setSealFile] = useState<File | null>(null);
  const [sealPreviewUrl, setSealPreviewUrl] = useState<string | null>(null);
  const [upiQrFile, setUpiQrFile] = useState<File | null>(null);
  const [upiQrPreviewUrl, setUpiQrPreviewUrl] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isPasswordSubmitting, setIsPasswordSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (logoPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
      if (sealPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(sealPreviewUrl);
      }
      if (upiQrPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(upiQrPreviewUrl);
      }
    };
  }, [logoPreviewUrl, sealPreviewUrl, upiQrPreviewUrl]);

  function resetLogoState(company: Company | null = null) {
    if (logoPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoFile(null);
    setLogoPreviewUrl(companyAssetPublicUrl(company?.logo_url));
    if (sealPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(sealPreviewUrl);
    }
    setSealFile(null);
    setSealPreviewUrl(companyAssetPublicUrl(company?.digital_seal_url));
    if (upiQrPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(upiQrPreviewUrl);
    }
    setUpiQrFile(null);
    setUpiQrPreviewUrl(companyAssetPublicUrl(company?.upi_qr_url));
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

    setLogoPreviewUrl(file ? URL.createObjectURL(file) : companyAssetPublicUrl(editingCompany?.logo_url));
  }

  function handleSealChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSealFile(file);

    if (sealPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(sealPreviewUrl);
    }

    setSealPreviewUrl(file ? URL.createObjectURL(file) : companyAssetPublicUrl(editingCompany?.digital_seal_url));
  }

  function handleUpiQrChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setUpiQrFile(file);

    if (upiQrPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(upiQrPreviewUrl);
    }

    setUpiQrPreviewUrl(file ? URL.createObjectURL(file) : companyAssetPublicUrl(editingCompany?.upi_qr_url));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: CompanyPayload = {
      name: String(formData.get("name") ?? "").trim(),
      legal_name: optionalValue(formData.get("legal_name")),
      email: optionalValue(formData.get("email")),
      phone: optionalValue(formData.get("phone")),
      website: optionalValue(formData.get("website")),
      address: optionalValue(formData.get("address")),
      gst_number: optionalValue(formData.get("gst_number")),
      logo_url: optionalValue(formData.get("logo_url")),
      digital_seal_url: optionalValue(formData.get("digital_seal_url")),
      bank_account_holder: optionalValue(formData.get("bank_account_holder")),
      bank_name: optionalValue(formData.get("bank_name")),
      bank_account_number: optionalValue(formData.get("bank_account_number")),
      bank_ifsc: optionalValue(formData.get("bank_ifsc")),
      bank_branch: optionalValue(formData.get("bank_branch")),
      upi_id: optionalValue(formData.get("upi_id")),
      upi_qr_url: optionalValue(formData.get("upi_qr_url")),
      default_terms: optionalValue(formData.get("default_terms")),
      default_notes: optionalValue(formData.get("default_notes")),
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
      upsertCompany(savedCompany);

      if (logoFile) {
        const logoUrl = await uploadCompanyLogo(savedCompany.id, logoFile);
        savedCompany = await masterDataApi.companies.update(savedCompany.id, { logo_url: logoUrl });
        upsertCompany(savedCompany);
      }

      if (sealFile) {
        const sealUrl = await uploadCompanySeal(savedCompany.id, sealFile);
        savedCompany = await masterDataApi.companies.update(savedCompany.id, { digital_seal_url: sealUrl });
        upsertCompany(savedCompany);
      }

      if (upiQrFile) {
        const upiQrUrl = await uploadCompanyUpiQr(savedCompany.id, upiQrFile);
        savedCompany = await masterDataApi.companies.update(savedCompany.id, { upi_qr_url: upiQrUrl });
        upsertCompany(savedCompany);
      }

      selectCompany(savedCompany.id);
      await refreshCompanies();
      closeModal();
    } catch (caughtError) {
      setFormError(caughtError instanceof Error ? caughtError.message : "Unable to save company.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");

    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      setPasswordMessage(null);
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      setPasswordMessage(null);
      return;
    }

    setIsPasswordSubmitting(true);
    setPasswordError(null);
    setPasswordMessage(null);
    try {
      await updateCurrentUserPassword(password);
      event.currentTarget.reset();
      setPasswordMessage("Password updated successfully.");
    } catch (caughtError) {
      setPasswordError(caughtError instanceof Error ? caughtError.message : "Unable to update password.");
    } finally {
      setIsPasswordSubmitting(false);
    }
  }

  const columns: DataTableColumn<Company>[] = [
    {
      header: "Company",
      cell: (company) => (
        <div className="flex items-center gap-3">
          {companyAssetPublicUrl(company.logo_url) ? (
            <img
              src={companyAssetPublicUrl(company.logo_url) ?? ""}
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
        description="Set up your company profile, branding, defaults, and quotation details."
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
            <CardDescription>Your active workspace for clients, projects, and rooms.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-4">
              {companyAssetPublicUrl(selectedCompany?.logo_url) ? (
                <img
                  src={companyAssetPublicUrl(selectedCompany?.logo_url) ?? ""}
                  alt={`${selectedCompany?.name ?? "Company"} logo`}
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
            <p className="text-slate-500">{selectedCompany?.website ?? "No website saved"}</p>
            <p className="text-slate-500">
              GST: {selectedCompany?.gst_number ?? "No GST number saved"}
            </p>
            <div className="flex items-center gap-4 rounded-lg border bg-slate-50 p-3">
              {companyAssetPublicUrl(selectedCompany?.digital_seal_url) ? (
                <img
                  src={companyAssetPublicUrl(selectedCompany?.digital_seal_url) ?? ""}
                  alt={`${selectedCompany?.name ?? "Company"} digital seal`}
                  className="h-16 w-20 rounded-lg border bg-white object-contain p-2"
                />
              ) : (
                <div className="flex h-16 w-20 items-center justify-center rounded-lg border border-dashed bg-white text-xs font-medium text-slate-400">
                  No seal
                </div>
              )}
              <p className="text-sm text-slate-500">
                {selectedCompany?.digital_seal_url ? "Digital seal ready for quotation PDFs" : "No digital seal uploaded"}
              </p>
            </div>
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
            <CardDescription>These defaults help keep your quotations consistent.</CardDescription>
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
              <p className="text-sm font-medium text-slate-950">GST Number</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.gst_number ?? "Not set"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">PDF style</p>
              <p className="mt-1 text-sm text-slate-500">Professional quotation PDF</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payment details</CardTitle>
          <CardDescription>Bank and UPI details shown automatically on quotation PDFs.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Bank name</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.bank_name ?? "Not set"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Account holder</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.bank_account_holder ?? "Not set"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Account number</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.bank_account_number ?? "Not set"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">IFSC Code</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.bank_ifsc ?? "Not set"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">Branch</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.bank_branch ?? "Optional"}</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-950">UPI ID</p>
              <p className="mt-1 text-sm text-slate-500">{selectedCompany?.upi_id ?? "Optional"}</p>
            </div>
          </div>
          <div className="flex min-w-40 flex-col items-center justify-center rounded-lg border bg-slate-50 p-4 text-center">
            {companyAssetPublicUrl(selectedCompany?.upi_qr_url) ? (
              <img
                src={companyAssetPublicUrl(selectedCompany?.upi_qr_url) ?? ""}
                alt={`${selectedCompany?.name ?? "Company"} UPI QR code`}
                className="h-28 w-28 rounded-lg border bg-white object-contain p-2"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-lg border border-dashed bg-white text-xs font-medium text-slate-400">
                No QR
              </div>
            )}
            <p className="mt-3 text-sm text-slate-500">
              {selectedCompany?.upi_qr_url ? "UPI QR ready for quotation PDFs" : "No UPI QR uploaded"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quotation defaults</CardTitle>
          <CardDescription>Default terms and notes used when a quotation does not define its own text.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-950">Default terms</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">
              {selectedCompany?.default_terms ?? "No default terms saved"}
            </p>
          </div>
          <div className="rounded-lg border bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-950">Default notes</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">
              {selectedCompany?.default_notes ?? "No default notes saved"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account security</CardTitle>
          <CardDescription>Change the password for your signed-in account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end" onSubmit={handlePasswordSubmit}>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">New password</span>
              <Input name="password" type="password" autoComplete="new-password" minLength={6} required />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Confirm password</span>
              <Input name="confirm_password" type="password" autoComplete="new-password" minLength={6} required />
            </label>
            <Button type="submit" disabled={isPasswordSubmitting}>
              {isPasswordSubmitting ? "Updating..." : "Update password"}
            </Button>
          </form>
          {passwordMessage ? (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {passwordMessage}
            </div>
          ) : null}
          {passwordError ? (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {passwordError}
            </div>
          ) : null}
        </CardContent>
      </Card>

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
          <TextField label="Website" name="website" defaultValue={editingCompany?.website ?? ""} />
          <TextField label="GST Number" name="gst_number" defaultValue={editingCompany?.gst_number ?? ""} />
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
          <TextField
            label="Digital Seal URL"
            name="digital_seal_url"
            defaultValue={editingCompany?.digital_seal_url ?? ""}
          />
          <TextField
            label="Account Holder Name"
            name="bank_account_holder"
            defaultValue={editingCompany?.bank_account_holder ?? ""}
          />
          <TextField label="Bank Name" name="bank_name" defaultValue={editingCompany?.bank_name ?? ""} />
          <TextField
            label="Account Number"
            name="bank_account_number"
            defaultValue={editingCompany?.bank_account_number ?? ""}
          />
          <TextField label="IFSC Code" name="bank_ifsc" defaultValue={editingCompany?.bank_ifsc ?? ""} />
          <TextField label="Branch Name" name="bank_branch" defaultValue={editingCompany?.bank_branch ?? ""} />
          <TextField label="UPI ID" name="upi_id" defaultValue={editingCompany?.upi_id ?? ""} />
          <TextField label="UPI QR URL" name="upi_qr_url" defaultValue={editingCompany?.upi_qr_url ?? ""} />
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
          <div className="space-y-2 md:col-span-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Upload digital company seal</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleSealChange}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] file:mr-4 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              />
            </label>
            <div className="flex items-center gap-4 rounded-lg border bg-slate-50 p-4">
              {sealPreviewUrl ? (
                <img
                  src={sealPreviewUrl}
                  alt="Digital company seal preview"
                  className="h-20 w-28 rounded-lg border bg-white object-contain p-2"
                />
              ) : (
                <div className="flex h-20 w-28 items-center justify-center rounded-lg border border-dashed bg-white text-xs font-medium text-slate-400">
                  No seal
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-slate-950">Digital seal preview</p>
                <p className="mt-1 text-sm text-slate-500">
                  Uploads to Supabase Storage bucket company-assets and saves the public URL for quotation PDFs.
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Upload UPI QR code</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUpiQrChange}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] file:mr-4 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              />
            </label>
            <div className="flex items-center gap-4 rounded-lg border bg-slate-50 p-4">
              {upiQrPreviewUrl ? (
                <img
                  src={upiQrPreviewUrl}
                  alt="UPI QR code preview"
                  className="h-24 w-24 rounded-lg border bg-white object-contain p-2"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-dashed bg-white text-xs font-medium text-slate-400">
                  No QR
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-slate-950">UPI QR preview</p>
                <p className="mt-1 text-sm text-slate-500">
                  Uploads to Supabase Storage bucket company-assets and saves the public URL for quotation PDFs.
                </p>
              </div>
            </div>
          </div>
          <div className="md:col-span-2">
            <TextareaField label="Address" name="address" defaultValue={editingCompany?.address ?? ""} />
          </div>
          <div className="md:col-span-2">
            <TextareaField
              label="Default Terms"
              name="default_terms"
              defaultValue={editingCompany?.default_terms ?? ""}
            />
          </div>
          <div className="md:col-span-2">
            <TextareaField
              label="Default Notes"
              name="default_notes"
              defaultValue={editingCompany?.default_notes ?? ""}
            />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
