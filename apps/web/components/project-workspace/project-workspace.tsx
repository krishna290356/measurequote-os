"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { boqApi, type BoqItem } from "@/lib/boq-api";
import {
  measurementApi,
  type MeasurementDeduction,
  type MeasurementPayload,
  type MeasurementRow,
} from "@/lib/measurement-api";
import { masterDataApi, type Client, type Project, type Room } from "@/lib/master-data-api";
import {
  deleteProjectDocumentFile,
  downloadProjectDocumentFile,
  projectDocumentsApi,
  uploadProjectDocumentFile,
  type ProjectDocument,
  type ProjectDocumentType,
} from "@/lib/project-documents";
import { quotationApi, type Quotation, type QuotationUpdatePayload, type QuotationWithLines } from "@/lib/quotation-api";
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
import { ProjectBoqTab } from "@/components/project-workspace/project-boq-tab";
import { ProjectDocumentsTab } from "@/components/project-workspace/project-documents-tab";
import { ProjectMeasurementsTab } from "@/components/project-workspace/project-measurements-tab";
import { ProjectOverviewTab } from "@/components/project-workspace/project-overview-tab";
import { ProjectQuotationsTab } from "@/components/project-workspace/project-quotations-tab";
import { ProjectRoomsTab } from "@/components/project-workspace/project-rooms-tab";
import { ProjectWorkspaceHeader } from "@/components/project-workspace/project-workspace-header";
import { ProjectWorkspaceModals } from "@/components/project-workspace/project-workspace-modals";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { ProjectWorkspaceTabs } from "@/components/project-workspace/project-workspace-tabs";
import type {
  BulkMeasurementCreateResult,
  WorkspaceTab,
} from "@/components/project-workspace/project-workspace-types";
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
  formatMeasurementClipboardText,
  formatLabel,
  latestByDate,
  measurementRowToPayload,
  shortDate,
} from "@/components/project-workspace/project-workspace-utils";

const workspaceTabIds: WorkspaceTab[] = ["overview", "rooms", "measurements", "boq", "quotations", "documents"];

function isWorkspaceTab(value: string | null): value is WorkspaceTab {
  return workspaceTabIds.includes(value as WorkspaceTab);
}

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
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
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
  const [isBulkMeasurementModalOpen, setIsBulkMeasurementModalOpen] = useState(false);
  const [deductionModalMode, setDeductionModalMode] = useState<"create" | "edit" | null>(null);
  const [editingDeduction, setEditingDeduction] = useState<MeasurementDeduction | null>(null);
  const [editingBoqItem, setEditingBoqItem] = useState<BoqItem | null>(null);
  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateTargetRoom, setTemplateTargetRoom] = useState<Room | null>(null);
  const [isTemplateSubmitting, setIsTemplateSubmitting] = useState(false);
  const [measurementSearch, setMeasurementSearch] = useState("");
  const [measurementRoomFilter, setMeasurementRoomFilter] = useState("all");
  const [measurementCategoryFilter, setMeasurementCategoryFilter] = useState("all");
  const [measurementCalculationFilter, setMeasurementCalculationFilter] = useState("all");
  const [selectedMeasurementIds, setSelectedMeasurementIds] = useState<string[]>([]);
  const [isBulkMeasurementBusy, setIsBulkMeasurementBusy] = useState(false);
  const [isBulkMeasurementCreateSubmitting, setIsBulkMeasurementCreateSubmitting] = useState(false);
  const [isDocumentUploading, setIsDocumentUploading] = useState(false);
  const [documentUploadProgress, setDocumentUploadProgress] = useState(0);
  const [areDocumentsLoading, setAreDocumentsLoading] = useState(false);
  const [documentsLoadedForProject, setDocumentsLoadedForProject] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const tab = new URLSearchParams(window.location.search).get("tab");
    if (isWorkspaceTab(tab)) {
      setActiveTab(tab);
    }
  }, [projectId]);

  const selectedMeasurement = useMemo(
    () => measurements.find((measurement) => measurement.id === selectedMeasurementId) ?? null,
    [measurements, selectedMeasurementId],
  );
  const latestQuotation = useMemo(() => latestByDate(quotations), [quotations]);
  const roomNameById = useMemo(() => new Map(rooms.map((room) => [room.id, room.name])), [rooms]);
  const measurementCategories = useMemo(
    () => [...new Set(measurements.map((measurement) => measurement.category).filter(Boolean) as string[])].sort(),
    [measurements],
  );

  const totals = useMemo(() => {
    const boqAmount = boqItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const quotationValue = quotations.reduce((sum, quotation) => sum + (Number(quotation.total) || 0), 0);
    return { boqAmount, quotationValue };
  }, [boqItems, quotations]);

  const filteredMeasurements = useMemo(() => {
    const normalizedSearch = measurementSearch.trim().toLowerCase();

    return measurements.filter((measurement) => {
      const roomName = roomNameById.get(measurement.room_id) ?? "";
      const searchableText = [
        measurement.item_name,
        measurement.category ?? "",
        roomName,
      ].join(" ").toLowerCase();

      const matchesSearch = normalizedSearch.length === 0 || searchableText.includes(normalizedSearch);
      const matchesRoom = measurementRoomFilter === "all" || measurement.room_id === measurementRoomFilter;
      const matchesCategory =
        measurementCategoryFilter === "all" || (measurement.category ?? "") === measurementCategoryFilter;
      const matchesCalculation =
        measurementCalculationFilter === "all" || measurement.calculation_type === measurementCalculationFilter;

      return matchesSearch && matchesRoom && matchesCategory && matchesCalculation;
    });
  }, [
    measurementCalculationFilter,
    measurementCategoryFilter,
    measurementRoomFilter,
    measurementSearch,
    measurements,
    roomNameById,
  ]);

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
        setDocuments([]);
        setDocumentsLoadedForProject(null);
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

  async function loadDocuments(options: { force?: boolean } = {}) {
    if (!selectedCompanyId || !projectId) {
      setDocuments([]);
      setDocumentsLoadedForProject(null);
      return;
    }

    if (!options.force && documentsLoadedForProject === projectId) {
      return;
    }

    setAreDocumentsLoading(true);
    setError(null);
    try {
      setDocuments(await projectDocumentsApi.list(selectedCompanyId, projectId));
      setDocumentsLoadedForProject(projectId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load project documents.");
    } finally {
      setAreDocumentsLoading(false);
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
    setDocuments([]);
    setDocumentsLoadedForProject(null);
  }, [selectedCompanyId, projectId]);

  useEffect(() => {
    if (activeTab === "documents") {
      void loadDocuments();
    }
  }, [activeTab, selectedCompanyId, projectId, documentsLoadedForProject]);

  useEffect(() => {
    void loadMeasurementDetails();
  }, [selectedCompanyId, projectId, selectedMeasurementId]);

  useEffect(() => {
    setSelectedMeasurementIds((current) =>
      current.filter((measurementId) => measurements.some((measurement) => measurement.id === measurementId)),
    );
  }, [measurements]);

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
      const updated = await quotationApi.generatePdf(selectedCompanyId, projectId, quotation.id);
      setQuotations((current) =>
        current
          .map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
          .sort((first, second) => new Date(second.created_at).getTime() - new Date(first.created_at).getTime()),
      );
      setQuotationDetail((current) =>
        current?.id === updated.id ? { ...current, ...updated } : current,
      );
      setSuccessMessage(`Generated PDF for ${quotation.quotation_number}.`);
    });
  }

  async function openPdf(quotation = latestQuotation) {
    if (!selectedCompanyId || !quotation) return;
    await runAction("open-pdf", async () => {
      await quotationApi.openPdf(selectedCompanyId, projectId, quotation.id);
    });
  }

  async function updateQuotation(quotation: Quotation, payload: QuotationUpdatePayload) {
    if (!selectedCompanyId) return;
    await runAction("update-quotation", async () => {
      const updated = await quotationApi.update(selectedCompanyId, quotation.id, payload);
      setSuccessMessage(`Updated quotation ${updated.quotation_number}.`);
      await loadWorkspace();
      await loadQuotationDetail(quotation.id);
    });
  }

  async function duplicateQuotation(quotation: Quotation) {
    if (!selectedCompanyId) return;
    await runAction("duplicate-quotation", async () => {
      const duplicate = await quotationApi.generate(selectedCompanyId, projectId, {
        discount_amount: quotation.discount_amount,
        tax_percent: quotation.tax_percent,
        terms: quotation.terms,
        notes: quotation.notes,
      });
      setQuotationDetail(duplicate);
      setSuccessMessage(`Duplicated as ${duplicate.quotation_number} version ${duplicate.version}.`);
      await loadWorkspace();
    });
  }

  async function deleteQuotation(quotation: Quotation) {
    if (!selectedCompanyId || !window.confirm(`Delete ${quotation.quotation_number} version ${quotation.version}? Draft quotations only can be deleted.`)) return;
    await runAction("delete-quotation", async () => {
      await quotationApi.delete(selectedCompanyId, quotation.id);
      setSuccessMessage(`Deleted quotation ${quotation.quotation_number}.`);
      if (quotationDetail?.id === quotation.id) {
        setQuotationDetail(null);
      }
      await loadWorkspace();
    });
  }

  async function uploadProjectDocument(
    file: File,
    documentType: ProjectDocumentType,
    notes: string | null,
    _onProgress: (progress: number) => void,
  ) {
    if (!selectedCompanyId) return;

    setIsDocumentUploading(true);
    setDocumentUploadProgress(0);
    setError(null);
    setSuccessMessage(null);
    let storagePath: string | null = null;

    try {
      storagePath = await uploadProjectDocumentFile({
        companyId: selectedCompanyId,
        projectId,
        file,
        onProgress: setDocumentUploadProgress,
      });
      const document = await projectDocumentsApi.create(selectedCompanyId, projectId, {
        document_name: file.name,
        document_type: documentType,
        storage_path: storagePath,
        file_size: file.size,
        mime_type: file.type || "application/octet-stream",
        notes,
      });
      setSuccessMessage(`Uploaded ${document.document_name}.`);
      setDocuments((current) => [document, ...current.filter((item) => item.id !== document.id)]);
      setDocumentsLoadedForProject(projectId);
    } catch (caughtError) {
      if (storagePath) {
        await deleteProjectDocumentFile(storagePath).catch(() => undefined);
      }
      setError(caughtError instanceof Error ? caughtError.message : "Unable to upload project document.");
      throw caughtError;
    } finally {
      setIsDocumentUploading(false);
      setDocumentUploadProgress(0);
    }
  }

  async function downloadProjectDocument(document: ProjectDocument) {
    setError(null);
    try {
      await downloadProjectDocumentFile(document);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to download project document.");
    }
  }

  async function deleteProjectDocument(document: ProjectDocument) {
    if (!selectedCompanyId || !window.confirm(`Delete ${document.document_name}?`)) return;

    await runAction("delete-document", async () => {
      await deleteProjectDocumentFile(document.storage_path);
      await projectDocumentsApi.delete(selectedCompanyId, projectId, document.id);
      setSuccessMessage(`Deleted ${document.document_name}.`);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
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

  async function createBulkMeasurements(
    roomId: string,
    payloads: MeasurementPayload[],
  ): Promise<BulkMeasurementCreateResult> {
    if (!selectedCompanyId || payloads.length === 0) {
      return { createdCount: 0, failedRows: [] };
    }

    setIsBulkMeasurementCreateSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    const failedRows: string[] = [];
    let createdCount = 0;
    let latestCreatedMeasurement: MeasurementRow | null = null;

    try {
      for (const payload of payloads) {
        try {
          latestCreatedMeasurement = await measurementApi.rows.create(
            selectedCompanyId,
            projectId,
            roomId,
            payload,
          );
          createdCount += 1;
        } catch (caughtError) {
          const message = caughtError instanceof Error ? caughtError.message : "Unknown error";
          failedRows.push(`${payload.item_name}: ${message}`);
        }
      }

      setSelectedRoomId(roomId);
      if (latestCreatedMeasurement) {
        setSelectedMeasurementId(latestCreatedMeasurement.id);
      }
      await loadWorkspace();

      if (failedRows.length > 0) {
        setError(
          `Created ${createdCount} measurement row${createdCount === 1 ? "" : "s"}, but ${failedRows.length} failed. ${failedRows.join(" | ")}`,
        );
      } else {
        setSuccessMessage(`Created ${createdCount} measurement row${createdCount === 1 ? "" : "s"}.`);
      }

      return { createdCount, failedRows };
    } finally {
      setIsBulkMeasurementCreateSubmitting(false);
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

  async function duplicateMeasurement(measurement: MeasurementRow) {
    if (!selectedCompanyId) return;

    await runAction("duplicate-measurement", async () => {
      const copied = await measurementApi.rows.create(
        selectedCompanyId,
        projectId,
        measurement.room_id,
        measurementRowToPayload(measurement),
      );
      setSelectedMeasurementId(copied.id);
      setSuccessMessage(`Duplicated ${measurement.item_name}.`);
      await loadWorkspace();
    });
  }

  async function copyMeasurementValues(measurement: MeasurementRow) {
    const roomName = roomNameById.get(measurement.room_id) ?? "Room";
    const text = formatMeasurementClipboardText(measurement, roomName);

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable in this browser.");
      }
      await navigator.clipboard.writeText(text);
      setError(null);
      setSuccessMessage("Copied measurement values.");
    } catch (caughtError) {
      setSuccessMessage(null);
      setError(caughtError instanceof Error ? caughtError.message : "Unable to copy measurement values.");
    }
  }

  function toggleMeasurementSelection(measurementId: string, isSelected: boolean) {
    setSelectedMeasurementIds((current) =>
      isSelected
        ? [...new Set([...current, measurementId])]
        : current.filter((currentId) => currentId !== measurementId),
    );
  }

  function selectVisibleMeasurements() {
    setSelectedMeasurementIds((current) => [
      ...new Set([...current, ...filteredMeasurements.map((measurement) => measurement.id)]),
    ]);
  }

  async function bulkDuplicateMeasurements() {
    if (!selectedCompanyId || selectedMeasurementIds.length === 0) return;

    setIsBulkMeasurementBusy(true);
    setError(null);
    setSuccessMessage(null);
    const selectedRows = measurements.filter((measurement) => selectedMeasurementIds.includes(measurement.id));
    const failedRows: string[] = [];
    let createdCount = 0;

    try {
      for (const measurement of selectedRows) {
        try {
          await measurementApi.rows.create(
            selectedCompanyId,
            projectId,
            measurement.room_id,
            measurementRowToPayload(measurement),
          );
          createdCount += 1;
        } catch (caughtError) {
          const message = caughtError instanceof Error ? caughtError.message : "Unknown error";
          failedRows.push(`${measurement.item_name}: ${message}`);
        }
      }

      setSelectedMeasurementIds([]);
      await loadWorkspace();
      if (failedRows.length > 0) {
        setError(`Duplicated ${createdCount} row${createdCount === 1 ? "" : "s"}, but ${failedRows.length} failed. ${failedRows.join(" | ")}`);
      } else {
        setSuccessMessage(`Duplicated ${createdCount} measurement row${createdCount === 1 ? "" : "s"}.`);
      }
    } finally {
      setIsBulkMeasurementBusy(false);
    }
  }

  async function bulkDeleteMeasurements() {
    if (!selectedCompanyId || selectedMeasurementIds.length === 0) return;
    const selectedRows = measurements.filter((measurement) => selectedMeasurementIds.includes(measurement.id));
    if (!window.confirm(`Delete ${selectedRows.length} selected measurement row${selectedRows.length === 1 ? "" : "s"}?`)) return;

    setIsBulkMeasurementBusy(true);
    setError(null);
    setSuccessMessage(null);
    const failedRows: string[] = [];
    let deletedCount = 0;

    try {
      for (const measurement of selectedRows) {
        try {
          await measurementApi.rows.delete(selectedCompanyId, projectId, measurement.id);
          deletedCount += 1;
        } catch (caughtError) {
          const message = caughtError instanceof Error ? caughtError.message : "Unknown error";
          failedRows.push(`${measurement.item_name}: ${message}`);
        }
      }

      setSelectedMeasurementIds([]);
      setDeductions([]);
      await loadWorkspace();
      if (failedRows.length > 0) {
        setError(`Deleted ${deletedCount} row${deletedCount === 1 ? "" : "s"}, but ${failedRows.length} failed. ${failedRows.join(" | ")}`);
      } else {
        setSuccessMessage(`Deleted ${deletedCount} measurement row${deletedCount === 1 ? "" : "s"}.`);
      }
    } finally {
      setIsBulkMeasurementBusy(false);
    }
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

  async function applyRateToBoqItems(items: BoqItem[], rate: string, scopeLabel: string) {
    if (!selectedCompanyId || items.length === 0) return;

    await runAction("apply-boq-rate", async () => {
      const failedRows: string[] = [];
      let updatedCount = 0;

      for (const item of items) {
        try {
          await boqApi.update(selectedCompanyId, projectId, item.id, { rate });
          updatedCount += 1;
        } catch (caughtError) {
          const message = caughtError instanceof Error ? caughtError.message : "Unknown error";
          failedRows.push(`${item.description}: ${message}`);
        }
      }

      await loadWorkspace();
      if (failedRows.length > 0) {
        setError(
          `Applied rate to ${updatedCount} BOQ item${updatedCount === 1 ? "" : "s"} in ${scopeLabel}, but ${failedRows.length} failed. ${failedRows.join(" | ")}`,
        );
      } else {
        setSuccessMessage(`Applied rate to ${updatedCount} BOQ item${updatedCount === 1 ? "" : "s"} in ${scopeLabel}.`);
      }
    });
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
      header: "",
      className: "w-10",
      cell: (measurement) => (
        <input
          type="checkbox"
          aria-label={`Select ${measurement.item_name}`}
          checked={selectedMeasurementIds.includes(measurement.id)}
          onChange={(event) => toggleMeasurementSelection(measurement.id, event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        />
      ),
    },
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
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => { setSelectedMeasurementId(measurement.id); setMeasurementModalMode("edit"); }}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => void duplicateMeasurement(measurement)}>Duplicate</Button>
          <Button size="sm" variant="ghost" onClick={() => void copyMeasurementValues(measurement)}>Copy values</Button>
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

      <div className="grid gap-4 md:grid-cols-2">
        <SummaryCard label="BOQ Value" value={formatMoney(totals.boqAmount)} hint={`${boqItems.length} BOQ lines`} size="large" />
        <SummaryCard label="Quotation Value" value={formatMoney(totals.quotationValue)} hint={`${quotations.length} quotation versions`} size="large" />
      </div>

      <ProjectWorkspaceTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === "overview" ? (
        <ProjectOverviewTab
          project={project}
          boqAmount={totals.boqAmount}
          quotationValue={totals.quotationValue}
          onTabChange={setActiveTab}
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
          roomFilter={measurementRoomFilter}
          onRoomFilterChange={(roomId) => {
            setMeasurementRoomFilter(roomId);
            if (roomId !== "all") {
              setSelectedRoomId(roomId);
              setSelectedMeasurementId(measurements.find((measurement) => measurement.room_id === roomId)?.id ?? "");
            }
          }}
          search={measurementSearch}
          onSearchChange={setMeasurementSearch}
          categoryFilter={measurementCategoryFilter}
          onCategoryFilterChange={setMeasurementCategoryFilter}
          calculationFilter={measurementCalculationFilter}
          onCalculationFilterChange={setMeasurementCalculationFilter}
          categories={measurementCategories}
          measurements={filteredMeasurements}
          allMeasurementCount={measurements.length}
          selectedMeasurementCount={selectedMeasurementIds.length}
          allVisibleSelected={filteredMeasurements.length > 0 && filteredMeasurements.every((measurement) => selectedMeasurementIds.includes(measurement.id))}
          isBulkBusy={isBulkMeasurementBusy}
          columns={measurementColumns}
          selectedMeasurement={selectedMeasurement}
          deductions={deductions}
          isLoadingDetails={isLoadingDetails}
          onSelectVisible={selectVisibleMeasurements}
          onClearSelection={() => setSelectedMeasurementIds([])}
          onBulkDuplicate={() => void bulkDuplicateMeasurements()}
          onBulkDelete={() => void bulkDeleteMeasurements()}
          onCreate={() => setMeasurementModalMode("create")}
          onCreateMultiple={() => setIsBulkMeasurementModalOpen(true)}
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
          rooms={rooms}
          measurements={measurements}
          columns={boqColumns}
          isGenerating={busyAction === "generate-boq"}
          isApplyingRate={busyAction === "apply-boq-rate"}
          onGenerate={generateBoq}
          onApplyRate={applyRateToBoqItems}
          onGenerateQuotation={() => setIsQuotationModalOpen(true)}
        />
      ) : null}

      {activeTab === "quotations" ? (
        <ProjectQuotationsTab
          quotations={quotations}
          quotationDetail={quotationDetail}
          isLoadingDetails={isLoadingDetails}
          onGenerate={() => setIsQuotationModalOpen(true)}
          onSelectQuotation={(quotation) => void loadQuotationDetail(quotation.id)}
          onUpdateQuotation={(quotation, payload) => void updateQuotation(quotation, payload)}
          onDuplicateQuotation={(quotation) => void duplicateQuotation(quotation)}
          onGeneratePdf={(quotation) => void generatePdf(quotation)}
          onOpenPdf={(quotation) => void openPdf(quotation)}
          onDeleteQuotation={(quotation) => void deleteQuotation(quotation)}
        />
      ) : null}

      {activeTab === "documents" ? (
        <ProjectDocumentsTab
          documents={documents}
          isLoading={areDocumentsLoading}
          isUploading={isDocumentUploading}
          uploadProgress={documentUploadProgress}
          onUpload={uploadProjectDocument}
          onDownload={downloadProjectDocument}
          onDelete={deleteProjectDocument}
        />
      ) : null}

      <ProjectWorkspaceModals
        roomModalMode={roomModalMode}
        measurementModalMode={measurementModalMode}
        deductionModalMode={deductionModalMode}
        isQuotationModalOpen={isQuotationModalOpen}
        isBulkMeasurementModalOpen={isBulkMeasurementModalOpen}
        isTemplateModalOpen={isTemplateModalOpen}
        templateTargetRoom={templateTargetRoom}
        project={project}
        rooms={rooms}
        selectedRoomId={selectedRoomId}
        editingRoom={editingRoom}
        editingDeduction={editingDeduction}
        editingBoqItem={editingBoqItem}
        selectedMeasurement={selectedMeasurement}
        isSubmitting={isSubmitting}
        isTemplateSubmitting={isTemplateSubmitting}
        isBulkMeasurementSubmitting={isBulkMeasurementCreateSubmitting}
        isGeneratingQuotation={busyAction === "generate-quotation"}
        onRoomClose={() => { setRoomModalMode(null); setEditingRoom(null); }}
        onMeasurementClose={() => setMeasurementModalMode(null)}
        onDeductionClose={() => { setDeductionModalMode(null); setEditingDeduction(null); }}
        onBoqClose={() => setEditingBoqItem(null)}
        onQuotationClose={() => setIsQuotationModalOpen(false)}
        onTemplateClose={() => { setIsTemplateModalOpen(false); setTemplateTargetRoom(null); }}
        onBulkMeasurementClose={() => setIsBulkMeasurementModalOpen(false)}
        onRoomSubmit={handleRoomSubmit}
        onMeasurementSubmit={handleMeasurementSubmit}
        onDeductionSubmit={handleDeductionSubmit}
        onBoqSubmit={handleBoqSubmit}
        onQuotationSubmit={generateQuotation}
        onCreateRoomFromTemplate={createRoomFromTemplate}
        onCreateMeasurementTemplates={createMeasurementTemplates}
        onCreateBulkMeasurements={createBulkMeasurements}
      />
    </div>
  );
}
