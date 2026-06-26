"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { boqApi, type BoqItem, type BoqItemPayload } from "@/lib/boq-api";
import { measurementApi, type MeasurementRow } from "@/lib/measurement-api";
import { masterDataApi, type Project, type Room } from "@/lib/master-data-api";
import { useCompany } from "@/components/company-provider";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";

const selectedBoqProjectKey = "measurequote:selected-boq-project-id";
const gstPercent = 18;

type BoqDraft = {
  quantity: string;
  rate: string;
  description: string;
};

type BoqWorkspaceItem = {
  item: BoqItem;
  measurement: MeasurementRow | null;
  roomId: string;
  roomName: string;
  itemName: string;
  category: string;
  quantity: string;
  rate: string;
  description: string;
  amount: number;
};

type BoqRoomGroup = {
  roomId: string;
  roomName: string;
  items: BoqWorkspaceItem[];
  subtotal: number;
  isManual: boolean;
};

function decimalValue(value: string | number | null | undefined, fallback = "0") {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
}

function formatMoney(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatCurrency(value: string | number) {
  return `₹${formatMoney(value)}`;
}

function formatQuantity(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  }).format(Number(value) || 0);
}

function BoqSummaryCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{hint}</p>
    </div>
  );
}

function BoqLoadingSkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        {[0, 1, 2].map((section) => (
          <Card key={section} className="overflow-hidden">
            <CardContent className="space-y-4 p-5">
              <LoadingSkeleton className="h-5 w-48" />
              <div className="grid gap-3 md:grid-cols-2">
                {[0, 1, 2, 3].map((item) => (
                  <LoadingSkeleton key={item} className="h-40" />
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <LoadingSkeleton className="h-96" />
    </div>
  );
}

export default function BoqPage() {
  const { selectedCompanyId, selectedCompany, isLoading: isCompanyLoading, error: companyError } =
    useCompany();
  const [projects, setProjects] = useState<Project[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [boqItems, setBoqItems] = useState<BoqItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, BoqDraft>>({});
  const [expandedRoomIds, setExpandedRoomIds] = useState<string[]>([]);
  const [savingItemIds, setSavingItemIds] = useState<string[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isLoadingBoq, setIsLoadingBoq] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const measurementById = useMemo(
    () => new Map(measurements.map((measurement) => [measurement.id, measurement])),
    [measurements],
  );

  const roomById = useMemo(() => new Map(rooms.map((room) => [room.id, room])), [rooms]);

  const boqWorkspaceItems = useMemo<BoqWorkspaceItem[]>(() => {
    return [...boqItems]
      .sort((first, second) => first.sort_order - second.sort_order)
      .map((item) => {
        const measurement = item.source_measurement_row_id
          ? measurementById.get(item.source_measurement_row_id) ?? null
          : null;
        const room = measurement ? roomById.get(measurement.room_id) ?? null : null;
        const draft = drafts[item.id];
        const quantity = decimalValue(draft?.quantity ?? item.quantity);
        const rate = decimalValue(draft?.rate ?? item.rate);
        const description = draft?.description ?? item.description;

        return {
          item,
          measurement,
          roomId: room?.id ?? "manual",
          roomName: room?.name ?? "Manual / Unassigned",
          itemName: measurement?.item_name ?? item.description,
          category: measurement?.category ?? (item.source_measurement_row_id ? "Uncategorized" : "Manual BOQ"),
          quantity,
          rate,
          description,
          amount: (Number(quantity) || 0) * (Number(rate) || 0),
        };
      });
  }, [boqItems, drafts, measurementById, roomById]);

  const roomGroups = useMemo<BoqRoomGroup[]>(() => {
    const grouped = new Map<string, BoqWorkspaceItem[]>();
    boqWorkspaceItems.forEach((item) => {
      grouped.set(item.roomId, [...(grouped.get(item.roomId) ?? []), item]);
    });

    return [...grouped.entries()]
      .map(([roomId, items]) => ({
        roomId,
        roomName: items[0]?.roomName ?? "Manual / Unassigned",
        items,
        subtotal: items.reduce((sum, item) => sum + item.amount, 0),
        isManual: roomId === "manual",
      }))
      .sort((first, second) => {
        if (first.isManual) return 1;
        if (second.isManual) return -1;
        const firstRoom = roomById.get(first.roomId);
        const secondRoom = roomById.get(second.roomId);
        return (firstRoom?.sort_order ?? 0) - (secondRoom?.sort_order ?? 0);
      });
  }, [boqWorkspaceItems, roomById]);

  const summary = useMemo(() => {
    const materialCost = boqWorkspaceItems.reduce((sum, item) => sum + item.amount, 0);
    const gst = (materialCost * gstPercent) / 100;
    const grandTotal = materialCost + gst;
    return {
      totalRooms: roomGroups.filter((group) => !group.isManual).length,
      totalItems: boqWorkspaceItems.length,
      materialCost,
      gst,
      grandTotal,
    };
  }, [boqWorkspaceItems, roomGroups]);

  async function loadProjects() {
    if (!selectedCompanyId) {
      setProjects([]);
      setRooms([]);
      setMeasurements([]);
      setSelectedProjectId("");
      setBoqItems([]);
      return;
    }

    setIsLoadingProjects(true);
    setError(null);
    try {
      const nextProjects = await masterDataApi.projects.list(selectedCompanyId);
      setProjects(nextProjects);
      const storedProjectId = window.localStorage.getItem(selectedBoqProjectKey);
      const preferredProject =
        nextProjects.find((project) => project.id === selectedProjectId) ??
        nextProjects.find((project) => project.id === storedProjectId) ??
        nextProjects[0];
      const nextProjectId = preferredProject?.id ?? "";
      setSelectedProjectId(nextProjectId);
      if (nextProjectId) {
        window.localStorage.setItem(selectedBoqProjectKey, nextProjectId);
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load projects.");
    } finally {
      setIsLoadingProjects(false);
    }
  }

  async function loadBoqWorkspace(projectId = selectedProjectId) {
    if (!selectedCompanyId || !projectId) {
      setRooms([]);
      setMeasurements([]);
      setBoqItems([]);
      return;
    }

    setIsLoadingBoq(true);
    setError(null);
    try {
      const [nextRooms, nextMeasurements, nextItems] = await Promise.all([
        masterDataApi.rooms.list(selectedCompanyId, projectId),
        measurementApi.rows.list(selectedCompanyId, projectId),
        boqApi.list(selectedCompanyId, projectId),
      ]);
      setRooms(nextRooms);
      setMeasurements(nextMeasurements);
      setBoqItems(nextItems);
      setDrafts({});
      setExpandedRoomIds((current) => {
        const nextRoomIds = new Set([
          ...nextItems
            .map((item) => {
              const measurement = item.source_measurement_row_id
                ? nextMeasurements.find((row) => row.id === item.source_measurement_row_id)
                : null;
              return measurement?.room_id ?? "manual";
            }),
        ]);
        const preserved = current.filter((roomId) => nextRoomIds.has(roomId));
        return preserved.length > 0 ? preserved : [...nextRoomIds];
      });
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load BOQ workspace.");
    } finally {
      setIsLoadingBoq(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, [selectedCompanyId]);

  useEffect(() => {
    void loadBoqWorkspace();
  }, [selectedCompanyId, selectedProjectId]);

  function handleProjectChange(projectId: string) {
    setSelectedProjectId(projectId);
    setRooms([]);
    setMeasurements([]);
    setBoqItems([]);
    setDrafts({});
    setExpandedRoomIds([]);
    setSuccessMessage(null);
    setInfoMessage(null);
    window.localStorage.setItem(selectedBoqProjectKey, projectId);
  }

  function updateDraft(item: BoqItem, patch: Partial<BoqDraft>) {
    setDrafts((current) => ({
      ...current,
      [item.id]: {
        quantity: current[item.id]?.quantity ?? item.quantity,
        rate: current[item.id]?.rate ?? item.rate,
        description: current[item.id]?.description ?? item.description,
        ...patch,
      },
    }));
  }

  function isDraftChanged(item: BoqItem) {
    const draft = drafts[item.id];
    if (!draft) return false;
    return draft.quantity !== item.quantity || draft.rate !== item.rate || draft.description !== item.description;
  }

  function toggleRoom(roomId: string) {
    setExpandedRoomIds((current) =>
      current.includes(roomId) ? current.filter((currentId) => currentId !== roomId) : [...current, roomId],
    );
  }

  async function generateBoq() {
    if (!selectedCompanyId || !selectedProjectId) {
      return;
    }

    setIsGenerating(true);
    setError(null);
    setSuccessMessage(null);
    setInfoMessage(null);
    try {
      const generatedItems = await boqApi.generate(selectedCompanyId, selectedProjectId);
      await loadBoqWorkspace(selectedProjectId);
      if (generatedItems.length === 0) {
        setInfoMessage("No measurement rows were found for this project. Add measurements before generating BOQ.");
      } else {
        setSuccessMessage(`Generated ${generatedItems.length} BOQ line${generatedItems.length === 1 ? "" : "s"} from measurements.`);
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to generate BOQ.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function saveBoqItem(item: BoqItem) {
    if (!selectedCompanyId || !selectedProjectId) {
      return;
    }

    const draft = drafts[item.id] ?? {
      quantity: item.quantity,
      rate: item.rate,
      description: item.description,
    };
    const payload: BoqItemPayload = {
      description: draft.description.trim(),
      quantity: decimalValue(draft.quantity),
      unit: item.unit,
      rate: decimalValue(draft.rate),
      sort_order: item.sort_order,
    };

    setSavingItemIds((current) => [...current, item.id]);
    setError(null);
    setSuccessMessage(null);
    try {
      await boqApi.update(selectedCompanyId, selectedProjectId, item.id, payload);
      setSuccessMessage("BOQ item saved. Amount was recalculated by the backend.");
      await loadBoqWorkspace(selectedProjectId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to update BOQ item.");
    } finally {
      setSavingItemIds((current) => current.filter((itemId) => itemId !== item.id));
    }
  }

  async function deleteBoqItem(item: BoqItem) {
    if (!selectedCompanyId || !selectedProjectId) {
      return;
    }

    setError(null);
    setSuccessMessage(null);
    try {
      await boqApi.delete(selectedCompanyId, selectedProjectId, item.id);
      setSuccessMessage("BOQ item deleted.");
      await loadBoqWorkspace(selectedProjectId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete BOQ item.");
    }
  }

  const isLoading = isCompanyLoading || isLoadingProjects || isLoadingBoq;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="BOQ Workspace"
        title="Professional estimating workspace"
        description="Review room-wise BOQ lines, tune rates inline, and prepare a quotation-ready estimate."
        action="Generate BOQ"
        onAction={generateBoq}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={() => loadBoqWorkspace()} /> : null}
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-4 text-sm font-medium text-emerald-800">{successMessage}</CardContent>
        </Card>
      ) : null}
      {infoMessage ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4 text-sm font-medium text-amber-800">{infoMessage}</CardContent>
        </Card>
      ) : null}

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_auto_auto] lg:items-end">
          <SelectField
            label="Project"
            value={selectedProjectId}
            onChange={(event) => handleProjectChange(event.target.value)}
            disabled={isLoadingProjects || projects.length === 0}
          >
            {projects.length === 0 ? (
              <option value="">No projects available</option>
            ) : (
              projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))
            )}
          </SelectField>
          <Button
            onClick={() => {
              void generateBoq();
            }}
            disabled={!selectedCompanyId || !selectedProjectId || isGenerating}
          >
            {isGenerating ? "Generating..." : "Generate BOQ from Measurements"}
          </Button>
          <Button
            variant="outline"
            disabled={!selectedCompanyId || !selectedProjectId}
            asChild={Boolean(selectedCompanyId && selectedProjectId)}
          >
            {selectedCompanyId && selectedProjectId ? (
              <Link href="/quotations">Generate Quotation</Link>
            ) : (
              "Generate Quotation"
            )}
          </Button>
        </CardContent>
      </Card>

      {selectedProject ? (
        <Card className="border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm">
          <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle>{selectedProject.name}</CardTitle>
              <CardDescription>
                {selectedCompany?.name ?? "Selected company"} · {rooms.length} room{rooms.length === 1 ? "" : "s"} · {measurements.length} measurement row{measurements.length === 1 ? "" : "s"}
              </CardDescription>
            </div>
            <StatusBadge status={selectedProject.status} />
          </CardHeader>
        </Card>
      ) : null}

      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or create a company before generating BOQ items."
          action="Open settings"
        />
      ) : null}
      {!isLoadingProjects && selectedCompanyId && projects.length === 0 ? (
        <EmptyState
          title="Create a project first"
          description="BOQ items belong to a project and are generated from project measurements."
          action="Go to projects"
        />
      ) : null}

      {isLoading ? <BoqLoadingSkeleton /> : null}

      {!isLoading && selectedProjectId && boqItems.length === 0 ? (
        <EmptyState
          title="No BOQ items yet"
          description="Generate BOQ from measurements. If no rows appear, add measurements to this project first."
          action="Generate BOQ"
          onAction={generateBoq}
        />
      ) : null}

      {!isLoading && boqItems.length > 0 ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
          <div className="space-y-5">
            {roomGroups.map((group) => {
              const isExpanded = expandedRoomIds.includes(group.roomId);
              return (
                <Card key={group.roomId} className="overflow-hidden border-slate-200 shadow-sm">
                  <button
                    type="button"
                    className="flex w-full flex-col gap-3 border-b bg-white px-5 py-4 text-left transition hover:bg-slate-50 md:flex-row md:items-center md:justify-between"
                    onClick={() => toggleRoom(group.roomId)}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{group.roomName}</CardTitle>
                        {group.isManual ? (
                          <Badge className="border-amber-200 bg-amber-50 text-amber-700">Manual</Badge>
                        ) : (
                          <Badge className="border-blue-200 bg-blue-50 text-blue-700">Room</Badge>
                        )}
                      </div>
                      <CardDescription>
                        {group.items.length} item{group.items.length === 1 ? "" : "s"} · subtotal {formatCurrency(group.subtotal)}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                      <span>{isExpanded ? "Collapse" : "Expand"}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-1">{isExpanded ? "−" : "+"}</span>
                    </div>
                  </button>

                  {isExpanded ? (
                    <CardContent className="space-y-4 bg-slate-50/60 p-4">
                      <div className="grid gap-4 lg:grid-cols-2">
                        {group.items.map((workspaceItem) => {
                          const item = workspaceItem.item;
                          const isSaving = savingItemIds.includes(item.id);
                          const hasChanges = isDraftChanged(item);

                          return (
                            <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div>
                                  <p className="text-sm font-semibold text-slate-950">{workspaceItem.itemName}</p>
                                  <p className="mt-1 text-xs text-slate-500">{workspaceItem.category}</p>
                                </div>
                                <Badge className="border-slate-200 bg-slate-50 text-slate-700">{item.unit}</Badge>
                              </div>

                              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                                <label className="space-y-1.5">
                                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Quantity</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.001"
                                    value={workspaceItem.quantity}
                                    onChange={(event) => updateDraft(item, { quantity: event.target.value })}
                                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                                  />
                                </label>
                                <label className="space-y-1.5">
                                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Rate</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={workspaceItem.rate}
                                    onChange={(event) => updateDraft(item, { rate: event.target.value })}
                                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                                  />
                                </label>
                                <div className="rounded-xl border bg-slate-50 p-3">
                                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Amount</p>
                                  <p className="mt-1 text-base font-semibold text-slate-950">{formatCurrency(workspaceItem.amount)}</p>
                                </div>
                              </div>

                              <label className="mt-3 block space-y-1.5">
                                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Notes</span>
                                <textarea
                                  value={workspaceItem.description}
                                  onChange={(event) => updateDraft(item, { description: event.target.value })}
                                  className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                                  placeholder="Add BOQ notes or commercial description"
                                />
                              </label>

                              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="text-xs text-slate-500">
                                  Qty {formatQuantity(workspaceItem.quantity)} × Rate {formatCurrency(workspaceItem.rate)}
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    disabled={!hasChanges || isSaving}
                                    onClick={() => void saveBoqItem(item)}
                                  >
                                    {isSaving ? "Saving..." : "Save"}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => void deleteBoqItem(item)}
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  ) : null}
                </Card>
              );
            })}
          </div>

          <aside className="xl:sticky xl:top-6">
            <Card className="border-blue-100 bg-white shadow-lg shadow-blue-950/5">
              <CardHeader>
                <CardTitle>BOQ Summary</CardTitle>
                <CardDescription>Live totals update as rates and quantities change.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <BoqSummaryCard
                  label="Total Rooms"
                  value={String(summary.totalRooms)}
                  hint="Room sections with BOQ items"
                />
                <BoqSummaryCard
                  label="Total Items"
                  value={String(summary.totalItems)}
                  hint="Estimate line items"
                />
                <BoqSummaryCard
                  label="Material Cost"
                  value={formatCurrency(summary.materialCost)}
                  hint="Project subtotal"
                />
                <BoqSummaryCard
                  label={`GST (${gstPercent}%)`}
                  value={formatCurrency(summary.gst)}
                  hint="Live tax preview"
                />
                <div className="rounded-2xl bg-slate-950 p-5 text-white shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-300">Grand Total</p>
                  <p className="mt-2 text-3xl font-semibold">{formatCurrency(summary.grandTotal)}</p>
                  <p className="mt-1 text-sm text-slate-300">Material cost + GST preview</p>
                </div>
                <Button className="w-full" variant="outline" asChild>
                  <Link href="/quotations">Generate Quotation</Link>
                </Button>
              </CardContent>
            </Card>
          </aside>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Quotation handoff</CardTitle>
          <CardDescription>
            Generate Quotation continues to open the existing quotation workflow without changing quotation or PDF behavior.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-950">Ready for quotation generation</p>
            <p className="text-sm text-slate-500">
              Review room subtotals, rates, and notes before moving forward.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/quotations">Generate Quotation</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
