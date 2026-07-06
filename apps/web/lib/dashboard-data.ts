import { boqApi, type BoqItem } from "@/lib/boq-api";
import { masterDataApi, type Client, type Project, type Room } from "@/lib/master-data-api";
import { measurementApi, type MeasurementRow } from "@/lib/measurement-api";
import { quotationApi, type Quotation } from "@/lib/quotation-api";

type AvailabilityKey = "rooms" | "measurements" | "boq" | "quotations";

export type DashboardQuotation = Quotation & {
  client: Client | null;
  project: Project | null;
};

export type DashboardActivity = {
  id: string;
  label: string;
  description: string;
  timestamp: string;
  type: "client" | "project" | "room" | "measurement" | "boq" | "quotation";
};

export type DashboardData = {
  clients: Client[];
  projects: Project[];
  rooms: Room[];
  measurements: MeasurementRow[];
  boqItems: BoqItem[];
  quotations: DashboardQuotation[];
  unavailable: AvailabilityKey[];
};

const DASHBOARD_CACHE_TTL_MS = 60_000;
const dashboardCache = new Map<string, { data: DashboardData; cachedAt: number }>();

async function fetchProjectCollection<T>(
  projects: Project[],
  key: AvailabilityKey,
  fetcher: (projectId: string) => Promise<T[]>,
) {
  const results = await Promise.allSettled(projects.map((project) => fetcher(project.id)));
  const items = results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  const unavailable = results.some((result) => result.status === "rejected") ? [key] : [];
  return { items, unavailable };
}

export function invalidateDashboardCache(companyId?: string) {
  if (companyId) {
    dashboardCache.delete(companyId);
    return;
  }

  dashboardCache.clear();
}

export async function loadDashboardData(
  companyId: string,
  options: { force?: boolean } = {},
): Promise<DashboardData> {
  const cached = dashboardCache.get(companyId);
  if (!options.force && cached && Date.now() - cached.cachedAt < DASHBOARD_CACHE_TTL_MS) {
    return cached.data;
  }

  const [clients, projects] = await Promise.all([
    masterDataApi.clients.list(companyId),
    masterDataApi.projects.list(companyId),
  ]);

  const [roomsResult, measurementsResult, boqResult, quotationsResult] = await Promise.all([
    fetchProjectCollection(projects, "rooms", (projectId) => masterDataApi.rooms.list(companyId, projectId)),
    fetchProjectCollection(projects, "measurements", (projectId) =>
      measurementApi.rows.list(companyId, projectId),
    ),
    fetchProjectCollection(projects, "boq", (projectId) => boqApi.list(companyId, projectId)),
    fetchProjectCollection(projects, "quotations", (projectId) =>
      quotationApi.list(companyId, projectId),
    ),
  ]);

  const projectById = new Map(projects.map((project) => [project.id, project]));
  const clientById = new Map(clients.map((client) => [client.id, client]));
  const quotations = quotationsResult.items.map((quotation) => {
    const project = projectById.get(quotation.project_id) ?? null;
    return {
      ...quotation,
      project,
      client: project ? clientById.get(project.client_id) ?? null : null,
    };
  });

  const data = {
    clients,
    projects,
    rooms: roomsResult.items,
    measurements: measurementsResult.items,
    boqItems: boqResult.items,
    quotations,
    unavailable: [
      ...roomsResult.unavailable,
      ...measurementsResult.unavailable,
      ...boqResult.unavailable,
      ...quotationsResult.unavailable,
    ],
  };

  dashboardCache.set(companyId, { data, cachedAt: Date.now() });
  return data;
}

export function buildRecentActivity(data: DashboardData): DashboardActivity[] {
  const activities: DashboardActivity[] = [
    ...data.clients.map((client) => ({
      id: `client-${client.id}`,
      label: client.name,
      description: "Client updated",
      timestamp: client.updated_at ?? client.created_at,
      type: "client" as const,
    })),
    ...data.projects.map((project) => ({
      id: `project-${project.id}`,
      label: project.name,
      description: `Project status: ${project.status}`,
      timestamp: project.updated_at ?? project.created_at,
      type: "project" as const,
    })),
    ...data.rooms.map((room) => ({
      id: `room-${room.id}`,
      label: room.name,
      description: "Room updated",
      timestamp: room.updated_at ?? room.created_at,
      type: "room" as const,
    })),
    ...data.measurements.map((measurement) => ({
      id: `measurement-${measurement.id}`,
      label: measurement.item_name,
      description: "Measurement updated",
      timestamp: measurement.updated_at ?? measurement.created_at,
      type: "measurement" as const,
    })),
    ...data.boqItems.map((item) => ({
      id: `boq-${item.id}`,
      label: item.description,
      description: "BOQ item updated",
      timestamp: item.updated_at ?? item.created_at,
      type: "boq" as const,
    })),
    ...data.quotations.map((quotation) => ({
      id: `quotation-${quotation.id}`,
      label: quotation.quotation_number,
      description: `Quotation ${quotation.status}`,
      timestamp: quotation.updated_at ?? quotation.created_at,
      type: "quotation" as const,
    })),
  ];

  return activities
    .filter((activity) => Boolean(activity.timestamp))
    .sort((first, second) => {
      return new Date(second.timestamp).getTime() - new Date(first.timestamp).getTime();
    })
    .slice(0, 8);
}
