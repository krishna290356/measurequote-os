import type { BoqItem } from "@/lib/boq-api";
import type { MeasurementDeduction, MeasurementRow } from "@/lib/measurement-api";
import type { Client, Project, Room } from "@/lib/master-data-api";
import type { Quotation, QuotationWithLines } from "@/lib/quotation-api";
import type { DataTableColumn } from "@/components/data-table";

export type WorkspaceTab = "overview" | "rooms" | "measurements" | "boq" | "quotations" | "timeline";

export type ActivityItem = {
  id: string;
  label: string;
  description: string;
  at: string;
  tone: "slate" | "blue" | "emerald" | "amber";
};

export type WorkflowStep = {
  label: string;
  active: boolean;
};

export type WorkspaceTabConfig = {
  id: WorkspaceTab;
  label: string;
};

export type ProjectWorkspaceState = {
  project: Project;
  client: Client | null;
  rooms: Room[];
  measurements: MeasurementRow[];
  boqItems: BoqItem[];
  quotations: Quotation[];
  latestQuotation: Quotation | undefined;
  quotationDetail: QuotationWithLines | null;
  workflowSteps: WorkflowStep[];
  activityFeed: ActivityItem[];
  boqAmount: number;
  quotationValue: number;
};

export type WorkspaceColumns = {
  roomColumns: DataTableColumn<Room>[];
  measurementColumns: DataTableColumn<MeasurementRow>[];
  boqColumns: DataTableColumn<BoqItem>[];
  quotationColumns: DataTableColumn<Quotation>[];
};

export type WorkspaceModalsState = {
  roomModalMode: "create" | "edit" | null;
  measurementModalMode: "create" | "edit" | null;
  deductionModalMode: "create" | "edit" | null;
  isQuotationModalOpen: boolean;
  editingRoom: Room | null;
  editingDeduction: MeasurementDeduction | null;
  editingBoqItem: BoqItem | null;
};
