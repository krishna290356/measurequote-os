"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { useCompany } from "@/components/company-provider";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormModal } from "@/components/form-modal";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  measurementApi,
  measurementCalculationTypes,
  measurementUnits,
  type MeasurementCalculationType,
  type MeasurementDeduction,
  type MeasurementDeductionPayload,
  type MeasurementHistory,
  type MeasurementPayload,
  type MeasurementRow,
  type MeasurementUnit,
} from "@/lib/measurement-api";
import { masterDataApi, type Project, type Room } from "@/lib/master-data-api";

const selectedMeasurementProjectKey = "measurequote:selected-measurement-project-id";
const selectedMeasurementRoomKey = "measurequote:selected-measurement-room-id";

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

function decimalValue(value: FormDataEntryValue | null, fallback = "0") {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function JsonBlock({ value }: { value: Record<string, unknown> | null }) {
  if (!value) {
    return <span className="text-slate-400">-</span>;
  }

  return (
    <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 text-xs leading-relaxed text-slate-100">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function QuantityCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

type MeasurementFieldsProps = {
  measurement?: MeasurementRow | null;
};

function MeasurementFields({ measurement }: MeasurementFieldsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <TextField label="Item name" name="item_name" required defaultValue={measurement?.item_name ?? ""} />
      <TextField label="Category" name="category" defaultValue={measurement?.category ?? ""} />
      <SelectField label="Calculation type" name="calculation_type" defaultValue={measurement?.calculation_type ?? "area_length_width"}>
        {measurementCalculationTypes.map((type) => (
          <option key={type} value={type}>
            {formatLabel(type)}
          </option>
        ))}
      </SelectField>
      <SelectField label="Input unit" name="input_unit" defaultValue={measurement?.input_unit ?? "ft"}>
        {measurementUnits.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </SelectField>
      <SelectField label="Output unit" name="output_unit" defaultValue={measurement?.output_unit ?? "sqft"}>
        {measurementUnits.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </SelectField>
      <TextField label="Length" name="length" type="number" step="0.001" min="0" defaultValue={measurement?.length ?? ""} />
      <TextField label="Width" name="width" type="number" step="0.001" min="0" defaultValue={measurement?.width ?? ""} />
      <TextField label="Height" name="height" type="number" step="0.001" min="0" defaultValue={measurement?.height ?? ""} />
      <TextField label="Quantity" name="quantity" type="number" step="0.001" min="0" defaultValue={measurement?.quantity ?? "1"} />
      <TextField label="Nos" name="nos" type="number" step="0.001" min="0" defaultValue={measurement?.nos ?? "1"} />
      <TextField
        label="Wastage percent"
        name="wastage_percent"
        type="number"
        step="0.001"
        min="0"
        defaultValue={measurement?.wastage_percent ?? "0"}
      />
      <div className="md:col-span-3">
        <TextareaField label="Notes" name="notes" defaultValue={measurement?.notes ?? ""} />
      </div>
    </div>
  );
}

type DeductionFieldsProps = {
  deduction?: MeasurementDeduction | null;
  selectedMeasurement?: MeasurementRow | null;
};

function DeductionFields({ deduction, selectedMeasurement }: DeductionFieldsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <TextField label="Label" name="label" required defaultValue={deduction?.label ?? ""} />
      <SelectField
        label="Calculation type"
        name="calculation_type"
        defaultValue={deduction?.calculation_type ?? selectedMeasurement?.calculation_type ?? "area_length_width"}
      >
        {measurementCalculationTypes.map((type) => (
          <option key={type} value={type}>
            {formatLabel(type)}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Input unit"
        name="input_unit"
        defaultValue={deduction?.input_unit ?? selectedMeasurement?.input_unit ?? "ft"}
      >
        {measurementUnits.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Output unit"
        name="output_unit"
        defaultValue={deduction?.output_unit ?? selectedMeasurement?.output_unit ?? "sqft"}
      >
        {measurementUnits.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </SelectField>
      <TextField label="Length" name="length" type="number" step="0.001" min="0" defaultValue={deduction?.length ?? ""} />
      <TextField label="Width" name="width" type="number" step="0.001" min="0" defaultValue={deduction?.width ?? ""} />
      <TextField label="Height" name="height" type="number" step="0.001" min="0" defaultValue={deduction?.height ?? ""} />
      <TextField label="Quantity" name="quantity" type="number" step="0.001" min="0" defaultValue={deduction?.quantity ?? "1"} />
    </div>
  );
}

export default function MeasurementsPage() {
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [projects, setProjects] = useState<Project[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRow[]>([]);
  const [deductions, setDeductions] = useState<MeasurementDeduction[]>([]);
  const [history, setHistory] = useState<MeasurementHistory[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedMeasurementId, setSelectedMeasurementId] = useState("");
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isLoadingMeasurements, setIsLoadingMeasurements] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [measurementModalMode, setMeasurementModalMode] = useState<"create" | "edit" | null>(null);
  const [deductionModalMode, setDeductionModalMode] = useState<"create" | "edit" | null>(null);
  const [editingDeduction, setEditingDeduction] = useState<MeasurementDeduction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );
  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );
  const selectedMeasurement = useMemo(
    () => measurements.find((measurement) => measurement.id === selectedMeasurementId) ?? null,
    [measurements, selectedMeasurementId],
  );
  const roomNameById = useMemo(() => new Map(rooms.map((room) => [room.id, room.name])), [rooms]);

  async function loadProjects() {
    if (!selectedCompanyId) {
      setProjects([]);
      setRooms([]);
      setMeasurements([]);
      setSelectedProjectId("");
      setSelectedRoomId("");
      setSelectedMeasurementId("");
      return;
    }

    setIsLoadingProjects(true);
    setError(null);
    try {
      const nextProjects = await masterDataApi.projects.list(selectedCompanyId);
      setProjects(nextProjects);
      const storedProjectId = window.localStorage.getItem(selectedMeasurementProjectKey);
      const preferredProject =
        nextProjects.find((project) => project.id === selectedProjectId) ??
        nextProjects.find((project) => project.id === storedProjectId) ??
        nextProjects[0];
      const nextProjectId = preferredProject?.id ?? "";
      setSelectedProjectId(nextProjectId);
      if (nextProjectId) {
        window.localStorage.setItem(selectedMeasurementProjectKey, nextProjectId);
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load projects.");
    } finally {
      setIsLoadingProjects(false);
    }
  }

  async function loadRooms(projectId = selectedProjectId) {
    if (!selectedCompanyId || !projectId) {
      setRooms([]);
      setMeasurements([]);
      setSelectedRoomId("");
      return;
    }

    setIsLoadingRooms(true);
    setError(null);
    try {
      const nextRooms = await masterDataApi.rooms.list(selectedCompanyId, projectId);
      setRooms(nextRooms);
      const storedRoomId = window.localStorage.getItem(selectedMeasurementRoomKey);
      const preferredRoom =
        nextRooms.find((room) => room.id === selectedRoomId) ??
        nextRooms.find((room) => room.id === storedRoomId) ??
        nextRooms[0];
      const nextRoomId = preferredRoom?.id ?? "";
      setSelectedRoomId(nextRoomId);
      if (nextRoomId) {
        window.localStorage.setItem(selectedMeasurementRoomKey, nextRoomId);
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load rooms.");
    } finally {
      setIsLoadingRooms(false);
    }
  }

  async function loadMeasurements(roomId = selectedRoomId) {
    if (!selectedCompanyId || !selectedProjectId || !roomId) {
      setMeasurements([]);
      setSelectedMeasurementId("");
      return [] as MeasurementRow[];
    }

    setIsLoadingMeasurements(true);
    setError(null);
    try {
      const nextMeasurements = await measurementApi.rows.list(selectedCompanyId, selectedProjectId, roomId);
      setMeasurements(nextMeasurements);
      setSelectedMeasurementId((currentMeasurementId) => {
        const selectedStillExists = nextMeasurements.some(
          (measurement) => measurement.id === currentMeasurementId,
        );
        return selectedStillExists ? currentMeasurementId : nextMeasurements[0]?.id ?? "";
      });
      return nextMeasurements;
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load measurements.");
      return [];
    } finally {
      setIsLoadingMeasurements(false);
    }
  }

  async function loadMeasurementDetails(measurementId = selectedMeasurementId) {
    if (!selectedCompanyId || !selectedProjectId || !measurementId) {
      setDeductions([]);
      setHistory([]);
      return;
    }

    setIsLoadingDetails(true);
    setError(null);
    try {
      const [nextDeductions, nextHistory] = await Promise.all([
        measurementApi.deductions.list(selectedCompanyId, selectedProjectId, measurementId),
        measurementApi.history.list(selectedCompanyId, selectedProjectId, measurementId),
      ]);
      setDeductions(nextDeductions);
      setHistory(nextHistory);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load measurement details.");
    } finally {
      setIsLoadingDetails(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, [selectedCompanyId]);

  useEffect(() => {
    void loadRooms();
  }, [selectedCompanyId, selectedProjectId]);

  useEffect(() => {
    void loadMeasurements();
  }, [selectedCompanyId, selectedProjectId, selectedRoomId]);

  useEffect(() => {
    void loadMeasurementDetails();
  }, [selectedCompanyId, selectedProjectId, selectedMeasurementId]);

  function handleProjectChange(projectId: string) {
    setSelectedProjectId(projectId);
    setSelectedRoomId("");
    setSelectedMeasurementId("");
    setDeductions([]);
    setHistory([]);
    window.localStorage.setItem(selectedMeasurementProjectKey, projectId);
  }

  function handleRoomChange(roomId: string) {
    setSelectedRoomId(roomId);
    setSelectedMeasurementId("");
    setDeductions([]);
    setHistory([]);
    window.localStorage.setItem(selectedMeasurementRoomKey, roomId);
  }

  function measurementPayloadFromForm(form: HTMLFormElement): MeasurementPayload {
    const formData = new FormData(form);
    return {
      item_name: String(formData.get("item_name") ?? "").trim(),
      category: optionalValue(formData.get("category")),
      input_unit: String(formData.get("input_unit") ?? "ft") as MeasurementUnit,
      output_unit: String(formData.get("output_unit") ?? "sqft") as MeasurementUnit,
      calculation_type: String(formData.get("calculation_type") ?? "area_length_width") as MeasurementCalculationType,
      length: optionalValue(formData.get("length")),
      width: optionalValue(formData.get("width")),
      height: optionalValue(formData.get("height")),
      quantity: decimalValue(formData.get("quantity"), "1"),
      nos: decimalValue(formData.get("nos"), "1"),
      wastage_percent: decimalValue(formData.get("wastage_percent"), "0"),
      notes: optionalValue(formData.get("notes")),
    };
  }

  function deductionPayloadFromForm(form: HTMLFormElement): MeasurementDeductionPayload {
    const formData = new FormData(form);
    return {
      label: String(formData.get("label") ?? "").trim(),
      input_unit: String(formData.get("input_unit") ?? selectedMeasurement?.input_unit ?? "ft") as MeasurementUnit,
      output_unit: String(formData.get("output_unit") ?? selectedMeasurement?.output_unit ?? "sqft") as MeasurementUnit,
      calculation_type: String(
        formData.get("calculation_type") ?? selectedMeasurement?.calculation_type ?? "area_length_width",
      ) as MeasurementCalculationType,
      length: optionalValue(formData.get("length")),
      width: optionalValue(formData.get("width")),
      height: optionalValue(formData.get("height")),
      quantity: decimalValue(formData.get("quantity"), "1"),
    };
  }

  async function refreshAfterMutation(measurementId?: string) {
    const nextMeasurements = await loadMeasurements(selectedRoomId);
    if (measurementId && nextMeasurements.some((measurement) => measurement.id === measurementId)) {
      setSelectedMeasurementId(measurementId);
      await loadMeasurementDetails(measurementId);
    }
  }

  async function handleMeasurementSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !selectedProjectId || !selectedRoomId) {
      return;
    }

    const payload = measurementPayloadFromForm(event.currentTarget);
    setIsSubmitting(true);
    setError(null);
    try {
      const savedMeasurement =
        measurementModalMode === "edit" && selectedMeasurement
          ? await measurementApi.rows.update(selectedCompanyId, selectedProjectId, selectedMeasurement.id, payload)
          : await measurementApi.rows.create(selectedCompanyId, selectedProjectId, selectedRoomId, payload);
      setMeasurementModalMode(null);
      await refreshAfterMutation(savedMeasurement.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save measurement.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteMeasurement(measurement: MeasurementRow) {
    if (!selectedCompanyId || !selectedProjectId) {
      return;
    }

    setError(null);
    try {
      await measurementApi.rows.delete(selectedCompanyId, selectedProjectId, measurement.id);
      setDeductions([]);
      setHistory([]);
      await loadMeasurements(selectedRoomId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete measurement.");
    }
  }

  async function handleDeductionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !selectedProjectId || !selectedMeasurement) {
      return;
    }

    const payload = deductionPayloadFromForm(event.currentTarget);
    setIsSubmitting(true);
    setError(null);
    try {
      if (deductionModalMode === "edit" && editingDeduction) {
        await measurementApi.deductions.update(selectedCompanyId, selectedProjectId, editingDeduction.id, payload);
      } else {
        await measurementApi.deductions.create(selectedCompanyId, selectedProjectId, selectedMeasurement.id, payload);
      }
      setDeductionModalMode(null);
      setEditingDeduction(null);
      await refreshAfterMutation(selectedMeasurement.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save deduction.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteDeduction(deduction: MeasurementDeduction) {
    if (!selectedCompanyId || !selectedProjectId || !selectedMeasurement) {
      return;
    }

    setError(null);
    try {
      await measurementApi.deductions.delete(selectedCompanyId, selectedProjectId, deduction.id);
      await refreshAfterMutation(selectedMeasurement.id);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete deduction.");
    }
  }

  const measurementColumns: DataTableColumn<MeasurementRow>[] = [
    {
      header: "Item",
      cell: (measurement) => (
        <button
          type="button"
          onClick={() => setSelectedMeasurementId(measurement.id)}
          className="text-left"
        >
          <p className="font-medium text-slate-950">{measurement.item_name}</p>
          <p className="text-sm text-slate-500">
            {measurement.category ?? "Uncategorized"} - {roomNameById.get(measurement.room_id) ?? "Room"}
          </p>
        </button>
      ),
    },
    { header: "Type", cell: (measurement) => formatLabel(measurement.calculation_type) },
    { header: "Units", cell: (measurement) => `${measurement.input_unit} to ${measurement.output_unit}` },
    { header: "Base", className: "text-right", cell: (measurement) => measurement.base_quantity },
    { header: "Deductions", className: "text-right", cell: (measurement) => measurement.deduction_quantity },
    { header: "Final", className: "text-right font-semibold", cell: (measurement) => measurement.final_quantity },
    {
      header: "Actions",
      className: "text-right",
      cell: (measurement) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedMeasurementId(measurement.id);
              setMeasurementModalMode("edit");
            }}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void deleteMeasurement(measurement);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const deductionColumns: DataTableColumn<MeasurementDeduction>[] = [
    {
      header: "Deduction",
      cell: (deduction) => (
        <div>
          <p className="font-medium text-slate-950">{deduction.label}</p>
          <p className="text-sm text-slate-500">{formatLabel(deduction.calculation_type)}</p>
        </div>
      ),
    },
    { header: "Units", cell: (deduction) => `${deduction.input_unit} to ${deduction.output_unit}` },
    { header: "Quantity", className: "text-right", cell: (deduction) => deduction.deduction_quantity },
    {
      header: "Actions",
      className: "text-right",
      cell: (deduction) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingDeduction(deduction);
              setDeductionModalMode("edit");
            }}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void deleteDeduction(deduction);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Measurements"
        title="Room-wise measurement rows"
        description="Capture room measurements, deductions, calculated quantities, and audit history from the backend engine."
        action="Create measurement"
        onAction={() => setMeasurementModalMode("create")}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={() => loadMeasurements()} /> : null}

      <Card>
        <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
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
          <SelectField
            label="Room"
            value={selectedRoomId}
            onChange={(event) => handleRoomChange(event.target.value)}
            disabled={isLoadingRooms || rooms.length === 0}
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
          </SelectField>
          <Button disabled={!selectedCompanyId || !selectedProjectId || !selectedRoomId} onClick={() => setMeasurementModalMode("create")}>
            Add row
          </Button>
        </CardContent>
      </Card>

      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or create a company before adding measurements."
          action="Open settings"
        />
      ) : null}
      {!isLoadingProjects && selectedCompanyId && projects.length === 0 ? (
        <EmptyState
          title="Create a project first"
          description="Measurements belong to projects and rooms."
          action="Go to projects"
        />
      ) : null}
      {!isLoadingRooms && selectedProject && rooms.length === 0 ? (
        <EmptyState
          title="Create a room first"
          description={`Add rooms to ${selectedProject.name} before measuring.`}
          action="Go to rooms"
        />
      ) : null}

      {isCompanyLoading || isLoadingProjects || isLoadingRooms || isLoadingMeasurements ? (
        <LoadingState label="Loading measurements..." />
      ) : null}

      {!isLoadingMeasurements && selectedRoom && measurements.length === 0 ? (
        <EmptyState
          title="No measurement rows yet"
          description={`Create the first measurement row for ${selectedRoom.name}.`}
          action="Create measurement"
          onAction={() => setMeasurementModalMode("create")}
        />
      ) : null}

      {!isLoadingMeasurements && measurements.length > 0 ? (
        <DataTable
          columns={measurementColumns}
          data={measurements}
          getRowKey={(measurement) => measurement.id}
        />
      ) : null}

      {selectedMeasurement ? (
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{selectedMeasurement.item_name}</CardTitle>
                    <CardDescription>
                      {formatLabel(selectedMeasurement.calculation_type)} - {selectedMeasurement.output_unit}
                    </CardDescription>
                  </div>
                  <Badge className="border-slate-200 bg-slate-50 text-slate-700">
                    {selectedMeasurement.category ?? "Uncategorized"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                <QuantityCard label="Base quantity" value={selectedMeasurement.base_quantity} />
                <QuantityCard label="Deductions" value={selectedMeasurement.deduction_quantity} />
                <QuantityCard label="Final quantity" value={selectedMeasurement.final_quantity} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle>Deductions</CardTitle>
                  <CardDescription>Add or edit deductions, then the backend recalculates final quantity.</CardDescription>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingDeduction(null);
                    setDeductionModalMode("create");
                  }}
                >
                  Add deduction
                </Button>
              </CardHeader>
              <CardContent>
                {isLoadingDetails ? <LoadingState label="Loading deductions..." /> : null}
                {!isLoadingDetails && deductions.length === 0 ? (
                  <EmptyState
                    title="No deductions"
                    description="Add openings, exclusions, or manual deduction quantities."
                    action="Add deduction"
                    onAction={() => setDeductionModalMode("create")}
                  />
                ) : null}
                {!isLoadingDetails && deductions.length > 0 ? (
                  <DataTable
                    columns={deductionColumns}
                    data={deductions}
                    getRowKey={(deduction) => deduction.id}
                  />
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Measurement history</CardTitle>
              <CardDescription>Audit trail for row and deduction changes.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoadingDetails ? <LoadingState label="Loading history..." /> : null}
              {!isLoadingDetails && history.length === 0 ? (
                <EmptyState
                  title="No history yet"
                  description="History appears after measurements or deductions are created or edited."
                  action="Refresh"
                  onAction={() => loadMeasurementDetails()}
                />
              ) : null}
              {!isLoadingDetails
                ? history.map((entry) => (
                    <div key={entry.id} className="rounded-xl border bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-950">
                            {formatLabel(entry.entity_type)} - {entry.action}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDate(entry.changed_at)} by {entry.changed_by ?? "system"}
                          </p>
                        </div>
                        <Badge>{entry.action}</Badge>
                      </div>
                      <div className="mt-4 grid gap-4 lg:grid-cols-2">
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Old values
                          </p>
                          <JsonBlock value={entry.old_values} />
                        </div>
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            New values
                          </p>
                          <JsonBlock value={entry.new_values} />
                        </div>
                      </div>
                    </div>
                  ))
                : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <FormModal
        open={measurementModalMode !== null}
        title={measurementModalMode === "edit" ? "Edit measurement row" : "Create measurement row"}
        description="The backend calculates base, deduction, and final quantities after save."
        submitLabel={measurementModalMode === "edit" ? "Save measurement" : "Create measurement"}
        isSubmitting={isSubmitting}
        onClose={() => setMeasurementModalMode(null)}
        onSubmit={handleMeasurementSubmit}
      >
        <MeasurementFields measurement={measurementModalMode === "edit" ? selectedMeasurement : null} />
      </FormModal>

      <FormModal
        open={deductionModalMode !== null}
        title={deductionModalMode === "edit" ? "Edit deduction" : "Add deduction"}
        description="Deduction changes automatically recalculate the parent measurement."
        submitLabel={deductionModalMode === "edit" ? "Save deduction" : "Add deduction"}
        isSubmitting={isSubmitting}
        onClose={() => {
          setDeductionModalMode(null);
          setEditingDeduction(null);
        }}
        onSubmit={handleDeductionSubmit}
      >
        <DeductionFields
          deduction={deductionModalMode === "edit" ? editingDeduction : null}
          selectedMeasurement={selectedMeasurement}
        />
      </FormModal>
    </div>
  );
}
