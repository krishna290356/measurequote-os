import { api, type ApiRequestOptions } from "@/lib/api";

export type UnitSystem = "metric" | "imperial";
export type ProjectStatus = "draft" | "measuring" | "quoted" | "approved" | "completed" | "archived";

export type Company = {
  id: string;
  name: string;
  legal_name: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  gst_number: string | null;
  logo_url: string | null;
  digital_seal_url: string | null;
  bank_account_holder: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_branch: string | null;
  upi_id: string | null;
  upi_qr_url: string | null;
  default_terms: string | null;
  default_notes: string | null;
  default_unit_system: UnitSystem;
  currency_code: string;
  created_at: string;
  updated_at: string;
};

export type Client = {
  id: string;
  company_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Project = {
  id: string;
  company_id: string;
  client_id: string;
  name: string;
  project_type: string | null;
  site_address: string | null;
  status: ProjectStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Room = {
  id: string;
  company_id: string;
  project_id: string;
  name: string;
  level: string | null;
  sort_order: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CompanyPayload = {
  name: string;
  legal_name?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  gst_number?: string | null;
  logo_url?: string | null;
  digital_seal_url?: string | null;
  bank_account_holder?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  bank_branch?: string | null;
  upi_id?: string | null;
  upi_qr_url?: string | null;
  default_terms?: string | null;
  default_notes?: string | null;
  default_unit_system?: UnitSystem;
  currency_code?: string;
};

export type ClientPayload = {
  name: string;
  email?: string | null;
  phone?: string | null;
  billing_address?: string | null;
  notes?: string | null;
};

export type ProjectPayload = {
  client_id: string;
  name: string;
  project_type?: string | null;
  site_address?: string | null;
  status?: ProjectStatus;
  notes?: string | null;
};

export type RoomPayload = {
  name: string;
  level?: string | null;
  sort_order?: number;
  notes?: string | null;
};

export const masterDataApi = {
  companies: {
    list: () => api.get<Company[]>("/api/v1/companies"),
    create: (payload: CompanyPayload) => api.post<Company>("/api/v1/companies", payload),
    update: (companyId: string, payload: Partial<CompanyPayload>) =>
      api.patch<Company>(`/api/v1/companies/${companyId}`, payload),
  },
  clients: {
    list: (companyId: string, options?: ApiRequestOptions) =>
      api.get<Client[]>(`/api/v1/companies/${companyId}/clients`, options),
    create: (companyId: string, payload: ClientPayload) =>
      api.post<Client>(`/api/v1/companies/${companyId}/clients`, payload),
    update: (companyId: string, clientId: string, payload: Partial<ClientPayload>) =>
      api.patch<Client>(`/api/v1/companies/${companyId}/clients/${clientId}`, payload),
    archive: (companyId: string, clientId: string) =>
      api.post<Client>(`/api/v1/companies/${companyId}/clients/${clientId}/archive`),
  },
  projects: {
    list: (companyId: string, options?: ApiRequestOptions) =>
      api.get<Project[]>(`/api/v1/companies/${companyId}/projects`, options),
    create: (companyId: string, payload: ProjectPayload) =>
      api.post<Project>(`/api/v1/companies/${companyId}/projects`, payload),
    update: (companyId: string, projectId: string, payload: Partial<ProjectPayload>) =>
      api.patch<Project>(`/api/v1/companies/${companyId}/projects/${projectId}`, payload),
    delete: (companyId: string, projectId: string) =>
      api.delete<null>(`/api/v1/companies/${companyId}/projects/${projectId}`),
  },
  rooms: {
    list: (companyId: string, projectId: string, options?: ApiRequestOptions) =>
      api.get<Room[]>(`/api/v1/companies/${companyId}/projects/${projectId}/rooms`, options),
    create: (companyId: string, projectId: string, payload: RoomPayload) =>
      api.post<Room>(`/api/v1/companies/${companyId}/projects/${projectId}/rooms`, payload),
    update: (companyId: string, projectId: string, roomId: string, payload: Partial<RoomPayload>) =>
      api.patch<Room>(`/api/v1/companies/${companyId}/projects/${projectId}/rooms/${roomId}`, payload),
    delete: (companyId: string, projectId: string, roomId: string) =>
      api.delete<null>(`/api/v1/companies/${companyId}/projects/${projectId}/rooms/${roomId}`),
  },
};
