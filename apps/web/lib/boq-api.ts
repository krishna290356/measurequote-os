import { api } from "@/lib/api";
import type { MeasurementUnit } from "@/lib/measurement-api";

export type BoqItem = {
  id: string;
  company_id: string;
  project_id: string;
  source_measurement_row_id: string | null;
  description: string;
  unit: MeasurementUnit;
  quantity: string;
  rate: string;
  amount: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type BoqItemPayload = {
  description: string;
  unit: MeasurementUnit;
  quantity: string;
  rate: string;
  sort_order: number;
};

export const boqApi = {
  generate: (companyId: string, projectId: string) =>
    api.post<BoqItem[]>(`/api/v1/companies/${companyId}/projects/${projectId}/boq/generate`),
  list: (companyId: string, projectId: string) =>
    api.get<BoqItem[]>(`/api/v1/companies/${companyId}/projects/${projectId}/boq`),
  get: (companyId: string, projectId: string, boqItemId: string) =>
    api.get<BoqItem>(`/api/v1/companies/${companyId}/projects/${projectId}/boq/${boqItemId}`),
  update: (companyId: string, projectId: string, boqItemId: string, payload: Partial<BoqItemPayload>) =>
    api.patch<BoqItem>(
      `/api/v1/companies/${companyId}/projects/${projectId}/boq/${boqItemId}`,
      payload,
    ),
  delete: (companyId: string, projectId: string, boqItemId: string) =>
    api.delete<null>(`/api/v1/companies/${companyId}/projects/${projectId}/boq/${boqItemId}`),
};
