"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { boqApi, type BoqItem } from "@/lib/boq-api";
import { measurementApi, type MeasurementDeduction, type MeasurementRow } from "@/lib/measurement-api";
import { masterDataApi, type Client, type Project, type Room } from "@/lib/master-data-api";
import { quotationApi, type Quotation, type QuotationWithLines } from "@/lib/quotation-api";
import { formatDate, formatMoney, formatQuantity } from "@/lib/quotation-management";
import { useCompany } from "@/components/company-provider";
import type { DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { LoadingState } from "@/components/loading-state";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ActivityFeed } from "@/components/project-workspace/activity-feed";
import { ProjectBoqTab } from "@/components/project-workspace/project-boq-tab";
import { ProjectMeasurementsTab } from "@/components/project-workspace/project-measurements-tab";
import { ProjectOverviewTab } from "@/components/project-workspace/project-overview-tab";
import { ProjectQuotationsTab } from "@/components/project-workspace/project-quotations-tab";
import { ProjectRoomsTab } from "@/components/project-workspace/project-rooms-tab";
import { ProjectTimelineTab } from "@/components/project-workspace/project-timeline-tab";
import { ProjectWorkspaceHeader } from "@/components/project-workspace/project-workspace-header";
import { ProjectWorkspaceModals } from "@/components/project-workspace/project-workspace-modals";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { ProjectWorkspaceTabs } from "@/components/project-workspace/project-workspace-tabs";
import type { ActivityItem, WorkspaceTab } from "@/components/project-workspace/project-workspace-types";
import {
  measurementTemplateToPayload,
  type MeasurementTemplate,
  type RoomTemplate,
  type RoomTemplateKey,
} from "@/components/project-workspace/project-workspace-templates";
import {
  buildBoqPayload,
  buildDeductionPayload,
  buildMeasurementPayload,
  buildQuotationPayload,
  buildRoomPayload,
  formatLabel,
  latestByDate,
  shortDate,
} from "@/components/project-workspace/project-workspace-utils";

export function ProjectWorkspace() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [project, setProject] = useState<Project | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRow[]>([]);
  const [boqItems, setBoqItems] = useState<BoqItem[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [quotationDetail, setQuotationDetail] = useState<QuotationWithLines | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedMeasurementId, setSelectedMeasurementId] = useState("");
  const [deductions, setDeductions] = useState<MeasurementDeduction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [roomModalMode, setRoomModalMode] = useState<"create" | "edit" | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [measurementModalMode, setMeasurementModalMode] = useState<"create" | "edit" | null>(null);
  const [deductionModalMode, setDeductionModalMode] = useState<"create" | "edit" | null>(null);
  const [editingDeduction, setEditingDeduction] = useState<MeasurementDeduction | null>(null);
  const [editingBoqItem, setEditingBoqItem] = useState<BoqItem | null>(null);
  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateTargetRoom, setTemplateTargetRoom] = useState<Room | null>(null);
  const [isTemplateSubmitting, setIsTemplateSubmitting] = useState(false);

  const selectedMeasurement = useMemo(
    () => measurements.find((measurement) => measurement.id === selectedMeasurementId) ?? null,
    [measurements, selectedMeasurementId],
  );
  const latestQuotation = useMemo(() => latestByDate(quotations), [quotations]);
  const roomNameById = useMemo(() => new Map(rooms.map((room) => [room.id, room.name])), [rooms]);

  const totals = useMemo(() => {
    const boqAmount = boqItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const quotationValue = quotations.reduce((sum, quotation) => sum + (Number(quotation.total) || 0), 0);
    return { boqAmount, quotationValue };
  }, [boqItems, quotations]);

  const workflowSteps = [
    { label: "Measurements", active: measurements.length > 0 },
    { label: "BOQ", active: boqItems.length > 0 },
    { label: "Quotation", active: quotations.length > 0 },
    { label: "PDF", active: Boolean(latestQuotation?.pdf_url) },
    { label: "Approved/Completed", active: project?.status === "approved" || project?.status === "completed" },
  ];

  const activityFeed = useMemo<ActivityItem[]>(() => {
    const activities: ActivityItem[] = [];
    if (project) {
      activities.push({ id: `project-created-${project.id}`, label: "Project created", description: project.name, at: project.created_at, tone: "slate" });
      activities.push({ id: `project-updated-${project.id}`, label: "Project updated", description: project.status, at: project.updated_at, tone: "blue" });
    }
    rooms.forEach((room) => activities.push({ id: `room-${room.id}`, label: "Room updated", description: room.name, at: room.updated_at, tone: "slate" }));
    measurements.forEach((measurement) => activities.push({
      id: `measurement-${measurement.id}`,
      label: "Measurement updated",
      description: `${measurement.item_name} - ${measurement.final_quantity} ${measurement.output_unit}`,
      at: measurement.updated_at,
      tone: "blue",
    }));
    boqItems.forEach((item) => activities.push({
      id: `boq-${item.id}`,
      label: "BOQ updated",
      description: `${item.description} - ${formatMoney(item.amount)}`,
      at: item.updated_at,
      tone: "amber",
    }));
    quotations.forEach((quotation) => {
      activities.push({
        id: `quotation-${quotation.id}`,
        label: "Quotation updated",
        description: `${quotation.quotation_number} - ${formatMoney(quotation.total)}`,
        at: quotation.updated_at,
        tone: "emerald",
      });
      if (quotation.pdf_generated_at) {
        activities.push({ id: `pdf-${quotation.id}`, label: "PDF generated", description: quotation.quotation_number, at: quotation.pdf_generated_at, tone: "emerald" });
      }
    });
    return activities.sort((first, second) => new Date(second.at).getTime() - new Date(first.at).getTime());
  }, [boqItems, measurements, project, quotations, rooms]);

  const nextAction = useMemo(() => {
    if (rooms.length === 0) return "Add the first room to start measurement capture.";
    if (measurements.length === 0) return "Add measurement rows for the project rooms.";
    if (boqItems.length === 0) return "Generate BOQ from captured measurements.";
    if (quotations.length === 0) return "Generate the first quotation from BOQ.";
    if (!latestQuotation?.pdf_url) return "Generate the client-ready quotation PDF.";
    return "Review project status and move toward approval or completion.";
  }, [boqItems.length, latestQuotation?.pdf_url, measurements.length, quotations.length, rooms.length]);

  async function loadWorkspace() {
    if (!selectedCompanyId || !projectId) return;

    setIsLoading(true);
    setError(null);
    try {
      const [nextProjects, nextClients] = await Promise.all([
        masterDataApi.projects.list(selectedCompanyId),
        masterDataApi.clients.list(selectedCompanyId),
      ]);
      const nextProject = nextProjects.find((item) => item.id === projectId) ?? null;
      if (!nextProject) {
        setProject(null);
        setClient(null);
        setRooms([]);
        setMeasurements([]);
        setBoqItems([]);
        setQuotations([]);
        setError("Project was not found in the selected company.");
        return;
      }

      const [nextRooms, nextMeasurements, nextBoqItems, nextQuotations] = await Promise.all([
        masterDataApi.rooms.list(selectedCompanyId, projectId),
        measurementApi.rows.list(selectedCompanyId, projectId),
        boqApi.list(selectedCompanyId, projectId),
        quotationApi.list(selectedCompanyId, projectId),
      ]);

      setProject(nextProject);
      setClient(nextClients.find((item) => item.id === nextProject.client_id) ?? null);
      setRooms(nextRooms);
      setMeasurements(nextMeasurements);
      setBoqItems(nextBoqItems);
      setQuotations([...nextQuotations].sort((first, second) => new Date(second.created_at).getTime() - new Date(first.created_at).getTime()));
      setSelectedRoomId((current) => (nextRooms.some((room) => room.id === current) ? current : nextRooms[0]?.id ?? ""));
      setSelectedMeasurementId((current) =>
        nextMeasurements.some((measurement) => measurement.id === current) ? current : nextMeasurements[0]?.id ?? "",
      );
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load project workspace.");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadMeasurementDetails(measurementId = selectedMeasurementId) {
    if (!selectedCompanyId || !projectId || !measurementId) {
      setDeductions([]);
      return;
    }

    setIsLoadingDetails(true);
    setError(null);
    try {
      setDeductions(await measurementApi.deductions.list(selectedCompanyId, projectId, measurementId));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load deductions.");
    } finally {
      setIsLoadingDetails(false);
    }
  }

  async function loadQuotationDetail(quotationId: string) {
    if (!selectedCompanyId) return;

    setIsLoadingDetails(true);
    setError(null);
    try {
      setQuotationDetail(await quotationApi.get(selectedCompanyId, quotationId));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load quotation detail.");
    } finally {
      setIsLoadingDetails(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
  }, [selectedCompanyId, projectId]);

  useEffect(() => {
    void loadMeasurementDetails();
  }, [selectedCompanyId, projectId, selectedMeasurementId]);

  useEffect(() => {
    if (!quotationDetail && latestQuotation) {
      void loadQuotationDetail(latestQuotation.id);
    }
  }, [latestQuotation?.id, quotationDetail]);

  async function runAction(label: string, action: () => Promise<void>) {
    setBusyAction(label);
    setError(null);
    setSuccessMessage(null);
    try {
      await action();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Action failed.");
    } finally {
      setBusyAction(null);
    }
  }

  async function generateBoq() {
    if (!selectedCompanyId) return;
    await runAction("generate-boq", async () => {
      const generated = await boqApi.generate(selectedCompanyId, projectId);
      setSuccessMessage(
        generated.length === 0
          ? "No measurement rows found. Add measurements before generating BOQ."
          : `Generated ${generated.length} BOQ line${generated.length === 1 ? "" : "s"}.`,
      );
      await loadWorkspace();
      setActiveTab("boq");
    });
  }

  async function generateQuotation(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!selectedCompanyId) return;
    const payload = event?.currentTarget
      ? buildQuotationPayload(event.currentTarget)
      : { discount_amount: "0", tax_percent: "0", terms: null, notes: null };

    setIsSubmitting(true);
    await runAction("generate-quotation", async () => {
      const quotation = await quotationApi.generate(selectedCompanyId, projectId, payload);
      setQuotationDetail(quotation);
      setIsQuotationModalOpen(false);
      setSuccessMessage(`Generated quotation ${quotation.quotation_number}.`);
      await loadWorkspace();
      setActiveTab("quotations");
    });
    setIsSubmitting(false);
  }

  async function generatePdf(quotation = latestQuotation) {
    if (!selectedCompanyId || !quotation) return;
    await runAction("generate-pdf", async () => {
      await quotationApi.generatePdf(selectedCompanyId, projectId, quotation.id);
      setSuccessMessage(`Generated PDF for ${quotation.quotation_number}.`);
      await loadWorkspace();
      await loadQuotationDetail(quotation.id);
    });
  }

  async function openPdf(quotation = latestQuotation) {
    if (!selectedCompanyId || !quotation) return;
    await runAction("open-pdf", async () => {
      await quotationApi.openPdf(selectedCompanyId, projectId, quotation.id);
    });
  }

  async function handleRoomSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId) return;

    setIsSubmitting(true);
    setError(null);
    try {
      if (roomModalMode === "edit" && editingRoom) {
        await masterDataApi.rooms.update(selectedCompanyId, projectId, editingRoom.id, buildRoomPayload(event.currentTarget));
      } else {
        await masterDataApi.rooms.create(selectedCompanyId, projectId, buildRoomPayload(event.currentTarget));
      }
      setRoomModalMode(null);
      setEditingRoom(null);
      await loadWorkspace();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save room.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function createRoomFromTemplate(template: RoomTemplate) {
    if (!selectedCompanyId) return null;

    setIsTemplateSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const createdRoom = await masterDataApi.rooms.create(selectedCompanyId, projectId, {
        name: template.name,
        level: template.level ?? null,
        sort_order: rooms.length + 1,
        notes: null,
      });
      setSelectedRoomId(createdRoom.id);
      setTemplateTargetRoom(createdRoom);
      setSuccessMessage(`Created ${createdRoom.name} from template.`);
      await loadWorkspace();
      return createdRoom;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to create room from template.");
      return null;
    } finally {
      setIsTemplateSubmitting(false);
    }
  }

  async function createMeasurementTemplates(
    roomId: string,
    _roomTemplateKey: RoomTemplateKey,
    templates: MeasurementTemplate[],
  ) {
    if (!selectedCompanyId) return;

    setIsTemplateSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    const failedRows: string[] = [];
    let createdCount = 0;

    try {
      for (const template of templates) {
        try {
          await measurementApi.rows.create(
            selectedCompanyId,
            projectId,
            roomId,
            measurementTemplateToPayload(template),
          );
          createdCount += 1;
        } catch (caughtError) {
          const message = caughtError instanceof Error ? caughtError.message : "Unknown error";
          failedRows.push(`${template.item_name}: ${message}`);
        }
      }

      setSelectedRoomId(roomId);
      setActiveTab("measurements");
      await loadWorkspace();
      if (failedRows.length > 0) {
        setError(`Created ${createdCount} row${createdCount === 1 ? "" : "s"}, but ${failedRows.length} failed. ${failedRows.join(" | ")}`);
      } else {
        setSuccessMessage(`Created ${createdCount} measurement template row${createdCount === 1 ? "" : "s"}.`);
        setIsTemplateModalOpen(false);
        setTemplateTargetRoom(null);
      }
    } finally {
      setIsTemplateSubmitting(false);
    }
  }

  async function deleteRoom(room: Room) {
    if (!selectedCompanyId || !window.confirm(`Delete ${room.name}?`)) return;
    await runAction("delete-room", async () => {
      await masterDataApi.rooms.delete(selectedCompanyId, projectId, room.id);
      await loadWorkspace();
    });
  }

  async function handleMeasurementSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !selectedRoomId) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const saved =
        measurementModalMode === "edit" && selectedMeasurement
          ? await measurementApi.rows.update(selectedCompanyId, projectId, selectedMeasurement.id, buildMeasurementPayload(event.currentTarget))
          : await measurementApi.rows.create(selectedCompanyId, projectId, selectedRoomId, buildMeasurementPayload(event.currentTarget));
      setMeasurementModalMode(null);
      setSelectedMeasurementId(saved.id);
      await loadWorkspace();
      await loadMeasurementDetails(saved.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save measurement.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteMeasurement(measurement: MeasurementRow) {
    if (!selectedCompanyId || !window.confirm(`Delete ${measurement.item_name}?`)) return;
    await runAction("delete-measurement", async () => {
      await measurementApi.rows.delete(selectedCompanyId, projectId, measurement.id);
      setDeductions([]);
      await loadWorkspace();
    });
  }

  async function handleDeductionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !selectedMeasurement) return;

    setIsSubmitting(true);
    setError(null);
    try {
      if (deductionModalMode === "edit" && editingDeduction) {
        await measurementApi.deductions.update(
          selectedCompanyId,
          projectId,
          editingDeduction.id,
          buildDeductionPayload(event.currentTarget, selectedMeasurement),
        );
      } else {
        await measurementApi.deductions.create(
          selectedCompanyId,
          projectId,
          selectedMeasurement.id,
          buildDeductionPayload(event.currentTarget, selectedMeasurement),
        );
      }
      setDeductionModalMode(null);
      setEditingDeduction(null);
      await loadWorkspace();
      await loadMeasurementDetails(selectedMeasurement.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save deduction.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteDeduction(deduction: MeasurementDeduction) {
    if (!selectedCompanyId || !selectedMeasurement) return;
    await runAction("delete-deduction", async () => {
      await measurementApi.deductions.delete(selectedCompanyId, projectId, deduction.id);
      await loadWorkspace();
      await loadMeasurementDetails(selectedMeasurement.id);
    });
  }

  async function handleBoqSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !editingBoqItem) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await boqApi.update(selectedCompanyId, projectId, editingBoqItem.id, buildBoqPayload(event.currentTarget, editingBoqItem));
      setEditingBoqItem(null);
      await loadWorkspace();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save BOQ item.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteBoqItem(item: BoqItem) {
    if (!selectedCompanyId) return;
    await runAction("delete-boq", async () => {
      await boqApi.delete(selectedCompanyId, projectId, item.id);
      await loadWorkspace();
    });
  }

  function continueWorkflow() {
    if (rooms.length === 0) {
      setActiveTab("rooms");
      setRoomModalMode("create");
    } else if (measurements.length === 0) {
      setActiveTab("measurements");
      setMeasurementModalMode("create");
    } else if (boqItems.length === 0) {
      void generateBoq();
    } else if (quotations.length === 0) {
      setIsQuotationModalOpen(true);
    } else if (!latestQuotation?.pdf_url) {
      void generatePdf(latestQuotation);
    } else {
      setActiveTab("timeline");
    }
  }

  const roomColumns: DataTableColumn<Room>[] = [
    { header: "Room", cell: (room) => <div><p className="font-medium text-slate-950">{room.name}</p><p className="text-sm text-slate-500">{room.notes ?? "No notes"}</p></div> },
    { header: "Level", cell: (room) => room.level ?? "-" },
    { header: "Sort", className: "text-right", cell: (room) => room.sort_order },
    { header: "Updated", cell: (room) => shortDate(room.updated_at) },
    {
      header: "Actions",
      className: "text-right",
      cell: (room) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => { setEditingRoom(room); setRoomModalMode("edit"); }}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => void deleteRoom(room)}>Delete</Button>
        </div>
      ),
    },
  ];

  const measurementColumns: DataTableColumn<MeasurementRow>[] = [
    {
      header: "Item",
      cell: (measurement) => (
        <button type="button" className="text-left" onClick={() => setSelectedMeasurementId(measurement.id)}>
          <p className="font-medium text-slate-950">{measurement.item_name}</p>
          <p className="text-sm text-slate-500">{roomNameById.get(measurement.room_id) ?? "Room"} - {measurement.category ?? "Uncategorized"}</p>
        </button>
      ),
    },
    { header: "Type", cell: (measurement) => formatLabel(measurement.calculation_type) },
    { header: "Base", className: "text-right", cell: (measurement) => measurement.base_quantity },
    { header: "Deductions", className: "text-right", cell: (measurement) => measurement.deduction_quantity },
    { header: "Final", className: "text-right font-semibold", cell: (measurement) => `${measurement.final_quantity} ${measurement.output_unit}` },
    {
      header: "Actions",
      className: "text-right",
      cell: (measurement) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => { setSelectedMeasurementId(measurement.id); setMeasurementModalMode("edit"); }}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => void deleteMeasurement(measurement)}>Delete</Button>
        </div>
      ),
    },
  ];

  const boqColumns: DataTableColumn<BoqItem>[] = [
    { header: "Description", cell: (item) => <div><p className="font-medium text-slate-950">{item.description}</p><p className="text-xs text-slate-500">{item.source_measurement_row_id ? "Generated from measurement" : "Manual item"}</p></div> },
    { header: "Quantity", className: "text-right", cell: (item) => formatQuantity(item.quantity) },
    { header: "Unit", cell: (item) => item.unit },
    { header: "Rate", className: "text-right", cell: (item) => formatMoney(item.rate) },
    { header: "Amount", className: "text-right font-semibold", cell: (item) => formatMoney(item.amount) },
    {
      header: "Actions",
      className: "text-right",
      cell: (item) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditingBoqItem(item)}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => void deleteBoqItem(item)}>Delete</Button>
        </div>
      ),
    },
  ];

  const quotationColumns: DataTableColumn<Quotation>[] = [
    {
      header: "Quotation",
      cell: (quotation) => (
        <button type="button" className="text-left" onClick={() => void loadQuotationDetail(quotation.id)}>
          <p className="font-medium text-slate-950">{quotation.quotation_number}</p>
          <p className="text-xs text-slate-500">Version {quotation.version} - {shortDate(quotation.created_at)}</p>
        </button>
      ),
    },
    { header: "Status", cell: (quotation) => <Badge className="border-blue-200 bg-blue-50 text-blue-700 capitalize">{quotation.status}</Badge> },
    { header: "Subtotal", className: "text-right", cell: (quotation) => formatMoney(quotation.subtotal) },
    { header: "Total", className: "text-right font-semibold", cell: (quotation) => formatMoney(quotation.total) },
    { header: "PDF", cell: (quotation) => quotation.pdf_url ? "Ready" : "Pending" },
    {
      header: "Actions",
      className: "text-right",
      cell: (quotation) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" asChild><Link href={`/quotations/${quotation.id}`}>View</Link></Button>
          <Button size="sm" variant="ghost" onClick={() => void generatePdf(quotation)}>PDF</Button>
          <Button size="sm" variant="ghost" disabled={!quotation.pdf_url} onClick={() => void openPdf(quotation)}>Open</Button>
        </div>
      ),
    },
  ];

  if (isCompanyLoading || isLoading) return <LoadingState label="Loading project workspace..." />;
  if (companyError) return <ErrorState message={companyError} />;
  if (error && !project) return <ErrorState message={error} onRetry={loadWorkspace} />;
  if (!project) return <EmptyState title="Project not found" description="This project could not be loaded for the selected company." action="Back to projects" />;

  return (
    <div className="space-y-6">
      <ProjectWorkspaceHeader
        project={project}
        client={client}
        roomsCount={rooms.length}
        boqCount={boqItems.length}
        latestQuotation={latestQuotation}
        workflowSteps={workflowSteps}
        busyAction={busyAction}
        onAddRoom={() => { setActiveTab("rooms"); setRoomModalMode("create"); }}
        onAddMeasurement={() => { setActiveTab("measurements"); setMeasurementModalMode("create"); }}
        onGenerateBoq={() => void generateBoq()}
        onGenerateQuotation={() => setIsQuotationModalOpen(true)}
        onPdfAction={() => latestQuotation?.pdf_url ? void openPdf(latestQuotation) : void generatePdf(latestQuotation)}
      />

      {error ? <ErrorState message={error} onRetry={loadWorkspace} /> : null}
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-4 text-sm font-medium text-emerald-800">{successMessage}</CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <SummaryCard label="Total rooms" value={String(rooms.length)} hint="Rooms in this project" />
        <SummaryCard label="Measurement rows" value={String(measurements.length)} hint="Captured measurement lines" />
        <SummaryCard label="BOQ value" value={formatMoney(totals.boqAmount)} hint={`${boqItems.length} BOQ lines`} />
        <SummaryCard label="Quotation value" value={formatMoney(totals.quotationValue)} hint={`${quotations.length} quotation versions`} />
        <SummaryCard label="Latest quotation" value={latestQuotation?.quotation_number ?? "-"} hint={latestQuotation ? `Version ${latestQuotation.version}` : "Not generated"} />
        <SummaryCard label="PDF status" value={latestQuotation?.pdf_url ? "Ready" : "Pending"} hint={latestQuotation?.pdf_generated_at ? shortDate(latestQuotation.pdf_generated_at) : "Awaiting generation"} />
      </div>

      <ProjectWorkspaceTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === "overview" ? (
        <ProjectOverviewTab
          project={project}
          client={client}
          rooms={rooms}
          measurements={measurements}
          boqItems={boqItems}
          quotations={quotations}
          latestQuotation={latestQuotation}
          workflowSteps={workflowSteps}
          activityFeed={activityFeed}
          nextAction={nextAction}
          onContinue={continueWorkflow}
          onGenerateQuotation={() => setIsQuotationModalOpen(true)}
          onOpenPdf={(quotation) => void openPdf(quotation)}
        />
      ) : null}

      {activeTab === "rooms" ? (
        <ProjectRoomsTab
          rooms={rooms}
          columns={roomColumns}
          onCreate={() => { setEditingRoom(null); setRoomModalMode("create"); }}
          onCreateFromTemplate={() => {
            setTemplateTargetRoom(null);
            setIsTemplateModalOpen(true);
          }}
        />
      ) : null}

      {activeTab === "measurements" ? (
        <ProjectMeasurementsTab
          rooms={rooms}
          selectedRoomId={selectedRoomId}
          onRoomChange={(roomId) => {
            setSelectedRoomId(roomId);
            setSelectedMeasurementId(measurements.find((measurement) => measurement.room_id === roomId)?.id ?? "");
          }}
          measurements={selectedRoomId ? measurements.filter((measurement) => measurement.room_id === selectedRoomId) : measurements}
          allMeasurementCount={measurements.length}
          columns={measurementColumns}
          selectedMeasurement={selectedMeasurement}
          deductions={deductions}
          isLoadingDetails={isLoadingDetails}
          onCreate={() => setMeasurementModalMode("create")}
          onCreateTemplateRows={() => {
            const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? null;
            setTemplateTargetRoom(selectedRoom);
            setIsTemplateModalOpen(true);
          }}
          onCreateDeduction={() => { setEditingDeduction(null); setDeductionModalMode("create"); }}
          onEditDeduction={(deduction) => { setEditingDeduction(deduction); setDeductionModalMode("edit"); }}
          onDeleteDeduction={deleteDeduction}
        />
      ) : null}

      {activeTab === "boq" ? (
        <ProjectBoqTab
          boqItems={boqItems}
          boqAmount={totals.boqAmount}
          columns={boqColumns}
          isGenerating={busyAction === "generate-boq"}
          onGenerate={generateBoq}
          onGenerateQuotation={() => setIsQuotationModalOpen(true)}
        />
      ) : null}

      {activeTab === "quotations" ? (
        <ProjectQuotationsTab
          quotations={quotations}
          quotationDetail={quotationDetail}
          columns={quotationColumns}
          isLoadingDetails={isLoadingDetails}
          onGenerate={() => setIsQuotationModalOpen(true)}
          onGeneratePdf={() => void generatePdf(quotationDetail ?? latestQuotation)}
          onOpenPdf={() => void openPdf(quotationDetail ?? latestQuotation)}
        />
      ) : null}

      {activeTab === "timeline" ? (
        <ProjectTimelineTab activityFeed={activityFeed} onRefresh={loadWorkspace} />
      ) : null}

      <ProjectWorkspaceModals
        roomModalMode={roomModalMode}
        measurementModalMode={measurementModalMode}
        deductionModalMode={deductionModalMode}
        isQuotationModalOpen={isQuotationModalOpen}
        isTemplateModalOpen={isTemplateModalOpen}
        templateTargetRoom={templateTargetRoom}
        editingRoom={editingRoom}
        editingDeduction={editingDeduction}
        editingBoqItem={editingBoqItem}
        selectedMeasurement={selectedMeasurement}
        isSubmitting={isSubmitting}
        isTemplateSubmitting={isTemplateSubmitting}
        isGeneratingQuotation={busyAction === "generate-quotation"}
        onRoomClose={() => { setRoomModalMode(null); setEditingRoom(null); }}
        onMeasurementClose={() => setMeasurementModalMode(null)}
        onDeductionClose={() => { setDeductionModalMode(null); setEditingDeduction(null); }}
        onBoqClose={() => setEditingBoqItem(null)}
        onQuotationClose={() => setIsQuotationModalOpen(false)}
        onTemplateClose={() => { setIsTemplateModalOpen(false); setTemplateTargetRoom(null); }}
        onRoomSubmit={handleRoomSubmit}
        onMeasurementSubmit={handleMeasurementSubmit}
        onDeductionSubmit={handleDeductionSubmit}
        onBoqSubmit={handleBoqSubmit}
        onQuotationSubmit={generateQuotation}
        onCreateRoomFromTemplate={createRoomFromTemplate}
        onCreateMeasurementTemplates={createMeasurementTemplates}
      />
    </div>
  );
}
