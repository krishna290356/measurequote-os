import { API_BASE_URL, api, type ApiRequestOptions } from "@/lib/api";
import type { MeasurementUnit } from "@/lib/measurement-api";
import { getAccessToken } from "@/lib/supabase-auth";

export type QuotationStatus = "draft" | "sent" | "accepted" | "rejected" | "expired";

export type Quotation = {
  id: string;
  company_id: string;
  project_id: string;
  quotation_number: string;
  version: number;
  status: QuotationStatus;
  subtotal: string;
  discount_amount: string;
  tax_percent: string;
  tax_amount: string;
  total: string;
  pdf_url: string | null;
  pdf_generated_at: string | null;
  terms: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type QuotationLine = {
  id: string;
  company_id: string;
  quotation_id: string;
  boq_item_id: string | null;
  description: string;
  unit: MeasurementUnit;
  quantity: string;
  rate: string;
  amount: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type QuotationWithLines = Quotation & {
  lines: QuotationLine[];
};

export type QuotationGeneratePayload = {
  discount_amount: string;
  tax_percent: string;
  terms?: string | null;
  notes?: string | null;
};

export type QuotationUpdatePayload = {
  status?: QuotationStatus;
  discount_amount?: string;
  tax_percent?: string;
  terms?: string | null;
  notes?: string | null;
};

function absoluteApiUrl(path: string) {
  return new URL(path, API_BASE_URL).toString();
}

async function openPdfInNewTab(path: string) {
  const accessToken = await getAccessToken();
  const response = await fetch(absoluteApiUrl(path), {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Unable to open PDF. Status ${response.status}`);
  }

  const pdfBlob = await response.blob();
  const pdfUrl = URL.createObjectURL(pdfBlob);
  window.open(pdfUrl, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60000);
}

export const quotationStatuses: QuotationStatus[] = [
  "draft",
  "sent",
  "accepted",
  "rejected",
  "expired",
];

export const quotationApi = {
  list: (companyId: string, projectId: string, options?: ApiRequestOptions) =>
    api.get<Quotation[]>(`/api/v1/companies/${companyId}/projects/${projectId}/quotations`, options),
  get: (companyId: string, quotationId: string) =>
    api.get<QuotationWithLines>(`/api/v1/companies/${companyId}/quotations/${quotationId}`),
  generate: (companyId: string, projectId: string, payload: QuotationGeneratePayload) =>
    api.post<QuotationWithLines>(
      `/api/v1/companies/${companyId}/projects/${projectId}/quotations/generate`,
      payload,
    ),
  update: (companyId: string, quotationId: string, payload: QuotationUpdatePayload) =>
    api.patch<Quotation>(`/api/v1/companies/${companyId}/quotations/${quotationId}`, payload),
  delete: (companyId: string, quotationId: string) =>
    api.delete<null>(`/api/v1/companies/${companyId}/quotations/${quotationId}`),
  generatePdf: (companyId: string, projectId: string, quotationId: string) =>
    api.post<Quotation>(
      `/api/v1/companies/${companyId}/projects/${projectId}/quotations/${quotationId}/pdf`,
    ),
  pdfUrl: (companyId: string, projectId: string, quotationId: string) =>
    absoluteApiUrl(`/api/v1/companies/${companyId}/projects/${projectId}/quotations/${quotationId}/pdf`),
  openPdf: (companyId: string, projectId: string, quotationId: string) =>
    openPdfInNewTab(`/api/v1/companies/${companyId}/projects/${projectId}/quotations/${quotationId}/pdf`),
};
