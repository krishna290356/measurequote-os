import { api } from "@/lib/api";

export type MeasurementUnit =
  | "mm"
  | "cm"
  | "m"
  | "inch"
  | "ft"
  | "sqft"
  | "sqm"
  | "sqmm"
  | "sqinch"
  | "rft"
  | "nos"
  | "pcs";

export type MeasurementCalculationType =
  | "area_length_width"
  | "area_length_height"
  | "wall_area_length_width_height"
  | "running_length"
  | "manual_quantity"
  | "volume_length_width_height";

export type MeasurementRow = {
  id: string;
  company_id: string;
  project_id: string;
  room_id: string;
  item_name: string;
  category: string | null;
  input_unit: MeasurementUnit;
  output_unit: MeasurementUnit;
  calculation_type: MeasurementCalculationType;
  length: string | null;
  width: string | null;
  height: string | null;
  quantity: string;
  nos: string;
  base_quantity: string;
  deduction_quantity: string;
  wastage_percent: string;
  final_quantity: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type MeasurementPayload = {
  item_name: string;
  category?: string | null;
  input_unit: MeasurementUnit;
  output_unit: MeasurementUnit;
  calculation_type: MeasurementCalculationType;
  length?: string | null;
  width?: string | null;
  height?: string | null;
  quantity: string;
  nos: string;
  wastage_percent: string;
  notes?: string | null;
};

export type MeasurementDeduction = {
  id: string;
  company_id: string;
  measurement_row_id: string;
  label: string;
  input_unit: MeasurementUnit;
  output_unit: MeasurementUnit;
  calculation_type: MeasurementCalculationType;
  length: string | null;
  width: string | null;
  height: string | null;
  quantity: string;
  deduction_quantity: string;
  created_at: string;
  updated_at: string;
};

export type MeasurementDeductionPayload = {
  label: string;
  input_unit: MeasurementUnit;
  output_unit: MeasurementUnit;
  calculation_type: MeasurementCalculationType;
  length?: string | null;
  width?: string | null;
  height?: string | null;
  quantity: string;
};

export type MeasurementHistory = {
  id: string;
  company_id: string;
  project_id: string;
  measurement_row_id: string | null;
  measurement_deduction_id: string | null;
  entity_type: string;
  action: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  changed_at: string;
  changed_by: string | null;
};

export const measurementUnits: MeasurementUnit[] = [
  "mm",
  "cm",
  "m",
  "inch",
  "ft",
  "sqft",
  "sqm",
  "sqmm",
  "sqinch",
  "rft",
  "nos",
  "pcs",
];

export const measurementCalculationTypes: MeasurementCalculationType[] = [
  "area_length_width",
  "area_length_height",
  "wall_area_length_width_height",
  "running_length",
  "manual_quantity",
  "volume_length_width_height",
];

export const measurementApi = {
  rows: {
    list: (companyId: string, projectId: string, roomId?: string) =>
      api.get<MeasurementRow[]>(`/api/v1/companies/${companyId}/projects/${projectId}/measurements`, {
        query: roomId ? { room_id: roomId } : undefined,
      }),
    create: (companyId: string, projectId: string, roomId: string, payload: MeasurementPayload) =>
      api.post<MeasurementRow>(
        `/api/v1/companies/${companyId}/projects/${projectId}/rooms/${roomId}/measurements`,
        payload,
      ),
    update: (
      companyId: string,
      projectId: string,
      measurementRowId: string,
      payload: Partial<MeasurementPayload>,
    ) =>
      api.patch<MeasurementRow>(
        `/api/v1/companies/${companyId}/projects/${projectId}/measurements/${measurementRowId}`,
        payload,
      ),
    delete: (companyId: string, projectId: string, measurementRowId: string) =>
      api.delete<null>(
        `/api/v1/companies/${companyId}/projects/${projectId}/measurements/${measurementRowId}`,
      ),
  },
  deductions: {
    list: (companyId: string, projectId: string, measurementRowId: string) =>
      api.get<MeasurementDeduction[]>(
        `/api/v1/companies/${companyId}/projects/${projectId}/measurements/${measurementRowId}/deductions`,
      ),
    create: (
      companyId: string,
      projectId: string,
      measurementRowId: string,
      payload: MeasurementDeductionPayload,
    ) =>
      api.post<MeasurementDeduction>(
        `/api/v1/companies/${companyId}/projects/${projectId}/measurements/${measurementRowId}/deductions`,
        payload,
      ),
    update: (
      companyId: string,
      projectId: string,
      deductionId: string,
      payload: Partial<MeasurementDeductionPayload>,
    ) =>
      api.patch<MeasurementDeduction>(
        `/api/v1/companies/${companyId}/projects/${projectId}/deductions/${deductionId}`,
        payload,
      ),
    delete: (companyId: string, projectId: string, deductionId: string) =>
      api.delete<null>(`/api/v1/companies/${companyId}/projects/${projectId}/deductions/${deductionId}`),
  },
  history: {
    list: (companyId: string, projectId: string, measurementRowId: string) =>
      api.get<MeasurementHistory[]>(
        `/api/v1/companies/${companyId}/projects/${projectId}/measurements/${measurementRowId}/history`,
      ),
  },
};
