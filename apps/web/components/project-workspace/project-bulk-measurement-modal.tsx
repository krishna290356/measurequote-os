"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

import { formatLabel } from "@/components/project-workspace/project-workspace-utils";
import type { BulkMeasurementCreateResult } from "@/components/project-workspace/project-workspace-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  measurementCalculationTypes,
  type MeasurementCalculationType,
  type MeasurementPayload,
} from "@/lib/measurement-api";
import type { Project, Room } from "@/lib/master-data-api";
import { cn } from "@/lib/utils";

type BulkMeasurementDraft = {
  clientId: string;
  item_name: string;
  category: string;
  calculation_type: MeasurementCalculationType;
  length: string;
  width: string;
  height: string;
  nos: string;
  wastage_percent: string;
  notes: string;
};

type BulkMeasurementPreset = {
  item_name: string;
  category: string;
};

type ProjectBulkMeasurementModalProps = {
  open: boolean;
  project: Project;
  rooms: Room[];
  selectedRoomId: string;
  isSubmitting: boolean;
  onClose: () => void;
  onCreateAll: (
    roomId: string,
    payloads: MeasurementPayload[],
  ) => Promise<BulkMeasurementCreateResult>;
};

const bulkMeasurementPresets: BulkMeasurementPreset[] = [
  { item_name: "Wall", category: "Wall" },
  { item_name: "Ceiling", category: "Ceiling" },
  { item_name: "Flooring", category: "Flooring" },
  { item_name: "TV Wall", category: "TV Unit" },
  { item_name: "Door Deduction", category: "Deduction" },
  { item_name: "Window Deduction", category: "Deduction" },
  { item_name: "Wardrobe", category: "Storage" },
  { item_name: "Panel", category: "Paneling" },
];

function createClientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random()}`;
}

function createDraft(
  overrides: Partial<Omit<BulkMeasurementDraft, "clientId">> = {},
): BulkMeasurementDraft {
  return {
    clientId: createClientId(),
    item_name: "",
    category: "",
    calculation_type: "area_length_width",
    length: "",
    width: "",
    height: "",
    nos: "1",
    wastage_percent: "0",
    notes: "",
    ...overrides,
  };
}

function optionalText(value: string) {
  const text = value.trim();
  return text.length > 0 ? text : null;
}

function decimalText(value: string, fallback: string) {
  const text = value.trim();
  return text.length > 0 ? text : fallback;
}

function draftToPayload(row: BulkMeasurementDraft): MeasurementPayload {
  return {
    item_name: row.item_name.trim(),
    category: optionalText(row.category),
    input_unit: "ft",
    output_unit: "sqft",
    calculation_type: row.calculation_type,
    length: optionalText(row.length),
    width: optionalText(row.width),
    height: optionalText(row.height),
    quantity: "1",
    nos: decimalText(row.nos, "1"),
    wastage_percent: decimalText(row.wastage_percent, "0"),
    notes: optionalText(row.notes),
  };
}

export function ProjectBulkMeasurementModal({
  open,
  project,
  rooms,
  selectedRoomId,
  isSubmitting,
  onClose,
  onCreateAll,
}: ProjectBulkMeasurementModalProps) {
  const [targetRoomId, setTargetRoomId] = useState(selectedRoomId);
  const [rows, setRows] = useState<BulkMeasurementDraft[]>([createDraft()]);
  const [modalError, setModalError] = useState<string | null>(null);
  const [failedRows, setFailedRows] = useState<string[]>([]);

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === targetRoomId) ?? null,
    [rooms, targetRoomId],
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    setTargetRoomId(selectedRoomId || rooms[0]?.id || "");
    setRows([createDraft()]);
    setModalError(null);
    setFailedRows([]);
  }, [open, rooms, selectedRoomId]);

  function updateRow(
    clientId: string,
    field: keyof BulkMeasurementDraft,
    value: string,
  ) {
    setRows((currentRows) =>
      currentRows.map((row) => (row.clientId === clientId ? { ...row, [field]: value } : row)),
    );
  }

  function addBlankRow() {
    setRows((currentRows) => [...currentRows, createDraft()]);
  }

  function addPresetRow(preset: BulkMeasurementPreset) {
    setRows((currentRows) => [
      ...currentRows,
      createDraft({
        item_name: preset.item_name,
        category: preset.category,
        notes: "Created from bulk preset",
      }),
    ]);
  }

  function duplicateRow(row: BulkMeasurementDraft) {
    const { clientId: _originalClientId, ...rowValues } = row;
    setRows((currentRows) => [
      ...currentRows,
      createDraft({
        ...rowValues,
        item_name: rowValues.item_name.trim() ? `${rowValues.item_name.trim()} Copy` : "",
      }),
    ]);
  }

  function removeRow(clientId: string) {
    setRows((currentRows) => currentRows.filter((row) => row.clientId !== clientId));
  }

  async function handleSubmit() {
    setModalError(null);
    setFailedRows([]);

    if (!targetRoomId) {
      setModalError("Select a room before creating measurement rows.");
      return;
    }

    if (rows.length === 0) {
      setModalError("Add at least one measurement row.");
      return;
    }

    const missingItemRows = rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.item_name.trim().length === 0);
    if (missingItemRows.length > 0) {
      setModalError(
        `Item name is required for row${missingItemRows.length === 1 ? "" : "s"} ${missingItemRows
          .map(({ index }) => index + 1)
          .join(", ")}.`,
      );
      return;
    }

    const result = await onCreateAll(targetRoomId, rows.map(draftToPayload));
    if (result.failedRows.length > 0) {
      setFailedRows(result.failedRows);
      return;
    }

    onClose();
  }

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20">
        <div className="border-b border-slate-100 bg-gradient-to-br from-white to-blue-50 px-6 py-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-700">
                Bulk Measurement Entry
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-slate-950">
                Add Multiple Measurements
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                Create wall, ceiling, flooring, panel, and deduction rows for the selected room using the existing measurement API.
              </p>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-white px-4 py-3 text-sm shadow-sm">
              <p className="font-semibold text-slate-950">{rows.length} row{rows.length === 1 ? "" : "s"} ready</p>
              <p className="text-slate-500">{selectedRoom?.name ?? "No room selected"}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
            <label className="space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Project</span>
              <Input value={project.name} disabled />
            </label>
            <label className="min-w-0 space-y-1.5 lg:min-w-[280px]">
              <span className="text-sm font-semibold text-slate-700">Room</span>
              <div className="relative min-w-0">
                <select
                  value={targetRoomId}
                  onChange={(event) => setTargetRoomId(event.target.value)}
                  disabled={rooms.length === 0 || isSubmitting}
                  className="h-10 w-full min-w-0 appearance-none truncate whitespace-nowrap rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-10 text-sm leading-5 shadow-sm shadow-slate-950/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                >
                  {rooms.length === 0 ? (
                    <option value="">No rooms available</option>
                  ) : (
                    rooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.name}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </label>
          </div>

          <Card className="border-blue-100 bg-blue-50/60 shadow-none">
            <CardContent className="space-y-3 p-4">
              <div>
                <p className="text-sm font-semibold text-slate-950">Quick presets</p>
                <p className="text-sm text-slate-500">
                  Click a preset to add a new editable measurement row.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {bulkMeasurementPresets.map((preset) => (
                  <Button
                    key={preset.item_name}
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => addPresetRow(preset)}
                  >
                    {preset.item_name}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {modalError ? (
            <Card className="border-red-200 bg-red-50 shadow-none">
              <CardContent className="p-4 text-sm font-medium text-red-700">{modalError}</CardContent>
            </Card>
          ) : null}
          {failedRows.length > 0 ? (
            <Card className="border-amber-200 bg-amber-50 shadow-none">
              <CardContent className="space-y-2 p-4 text-sm text-amber-800">
                <p className="font-semibold">Some rows could not be created:</p>
                <ul className="list-disc space-y-1 pl-5">
                  {failedRows.map((failure) => (
                    <li key={failure}>{failure}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="min-w-[1180px]">
              <div className="grid grid-cols-[1.1fr_0.95fr_1.15fr_0.7fr_0.7fr_0.7fr_0.65fr_0.75fr_1fr_0.85fr] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>Item name</span>
                <span>Category</span>
                <span>Calculation type</span>
                <span>Length</span>
                <span>Width</span>
                <span>Height</span>
                <span>Nos</span>
                <span>Wastage %</span>
                <span>Notes</span>
                <span className="text-right">Actions</span>
              </div>
              {rows.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-slate-500">
                  No draft rows yet. Add a blank row or choose a preset.
                </div>
              ) : (
                rows.map((row, index) => (
                  <div
                    key={row.clientId}
                    className={cn(
                      "grid grid-cols-[1.1fr_0.95fr_1.15fr_0.7fr_0.7fr_0.7fr_0.65fr_0.75fr_1fr_0.85fr] gap-3 px-4 py-3",
                      index !== rows.length - 1 && "border-b border-slate-100",
                    )}
                  >
                    <Input
                      value={row.item_name}
                      onChange={(event) => updateRow(row.clientId, "item_name", event.target.value)}
                      placeholder="Wall 1"
                      disabled={isSubmitting}
                    />
                    <Input
                      value={row.category}
                      onChange={(event) => updateRow(row.clientId, "category", event.target.value)}
                      placeholder="Wall"
                      disabled={isSubmitting}
                    />
                    <select
                      value={row.calculation_type}
                      onChange={(event) =>
                        updateRow(row.clientId, "calculation_type", event.target.value as MeasurementCalculationType)
                      }
                      disabled={isSubmitting}
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                    >
                      {measurementCalculationTypes.map((calculationType) => (
                        <option key={calculationType} value={calculationType}>
                          {formatLabel(calculationType)}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      min="0"
                      step="0.001"
                      value={row.length}
                      onChange={(event) => updateRow(row.clientId, "length", event.target.value)}
                      disabled={isSubmitting}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.001"
                      value={row.width}
                      onChange={(event) => updateRow(row.clientId, "width", event.target.value)}
                      disabled={isSubmitting}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.001"
                      value={row.height}
                      onChange={(event) => updateRow(row.clientId, "height", event.target.value)}
                      disabled={isSubmitting}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.001"
                      value={row.nos}
                      onChange={(event) => updateRow(row.clientId, "nos", event.target.value)}
                      disabled={isSubmitting}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.001"
                      value={row.wastage_percent}
                      onChange={(event) => updateRow(row.clientId, "wastage_percent", event.target.value)}
                      disabled={isSubmitting}
                    />
                    <Input
                      value={row.notes}
                      onChange={(event) => updateRow(row.clientId, "notes", event.target.value)}
                      placeholder="Optional"
                      disabled={isSubmitting}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSubmitting}
                        onClick={() => duplicateRow(row)}
                      >
                        Duplicate
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isSubmitting}
                        onClick={() => removeRow(row.clientId)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/90 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">
            Defaults: input unit ft, output unit sqft, quantity 1, calculation area length x width.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="button" variant="outline" onClick={addBlankRow} disabled={isSubmitting}>
              Add new row
            </Button>
            <Button type="button" onClick={() => void handleSubmit()} disabled={isSubmitting || rooms.length === 0}>
              {isSubmitting ? "Creating rows..." : "Create all rows"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
