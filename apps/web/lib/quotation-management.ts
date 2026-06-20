import { masterDataApi, type Client, type Project } from "@/lib/master-data-api";
import { quotationApi, type Quotation } from "@/lib/quotation-api";

export type ManagedQuotation = Quotation & {
  client: Client | null;
  project: Project | null;
};

export type QuotationReferenceData = {
  clients: Client[];
  projects: Project[];
  quotations: ManagedQuotation[];
};

export function formatMoney(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
    currency: "INR",
  }).format(Number(value) || 0);
}

export function formatQuantity(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  }).format(Number(value) || 0);
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatStatus(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export async function loadQuotationReferenceData(companyId: string): Promise<QuotationReferenceData> {
  const [clients, projects] = await Promise.all([
    masterDataApi.clients.list(companyId),
    masterDataApi.projects.list(companyId),
  ]);

  const quotationsByProject = await Promise.all(
    projects.map(async (project) => {
      const quotations = await quotationApi.list(companyId, project.id);
      return quotations.map((quotation) => ({ quotation, project }));
    }),
  );

  const clientById = new Map(clients.map((client) => [client.id, client]));
  const quotations = quotationsByProject
    .flat()
    .map(({ quotation, project }) => ({
      ...quotation,
      project,
      client: clientById.get(project.client_id) ?? null,
    }))
    .sort((first, second) => {
      return new Date(second.created_at).getTime() - new Date(first.created_at).getTime();
    });

  return { clients, projects, quotations };
}
