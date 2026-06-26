"use client";

import { useEffect, useState, type FormEvent } from "react";

import { FormModal } from "@/components/form-modal";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { ProjectBulkMeasurementModal } from "@/components/project-workspace/project-bulk-measurement-modal";
import { formatLabel } from "@/components/project-workspace/project-workspace-utils";
import type {
  BulkMeasurementCreateResult,
  WorkspaceModalsState,
} from "@/components/project-workspace/project-workspace-types";
import {
  getMeasurementTemplates,
  roomTemplates,
  type MeasurementTemplate,
  type RoomTemplate,
  type RoomTemplateKey,
} from "@/components/project-workspace/project-workspace-templates";
import {
  measurementCalculationTypes,
  measurementUnits,
  type MeasurementDeduction,
  type MeasurementPayload,
  type MeasurementRow,
} from "@/lib/measurement-api";
import type { Project, Room } from "@/lib/master-data-api";
import type { BoqItem } from "@/lib/boq-api";
import { formatMoney } from "@/lib/quotation-management";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ProjectWorkspaceModalsProps = WorkspaceModalsState & {
  isTemplateModalOpen: boolean;
  templateTargetRoom: Room | null;
  project: Project;
  rooms: Room[];
  selectedRoomId: string;
  selectedMeasurement: MeasurementRow | null;
  isSubmitting: boolean;
  isTemplateSubmitting: boolean;
  isBulkMeasurementSubmitting: boolean;
  isGeneratingQuotation: boolean;
  onRoomClose: () => void;
  onMeasurementClose: () => void;
  onDeductionClose: () => void;
  onBoqClose: () => void;
  onQuotationClose: () => void;
  onTemplateClose: () => void;
  onBulkMeasurementClose: () => void;
  onRoomSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onMeasurementSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDeductionSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onBoqSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onQuotationSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCreateRoomFromTemplate: (template: RoomTemplate) => Promise<Room | null>;
  onCreateMeasurementTemplates: (
    roomId: string,
    roomTemplateKey: RoomTemplateKey,
    templates: MeasurementTemplate[],
  ) => Promise<void>;
  onCreateBulkMeasurements: (
    roomId: string,
    payloads: MeasurementPayload[],
  ) => Promise<BulkMeasurementCreateResult>;
};

function MeasurementFields({ measurement }: { measurement?: MeasurementRow | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <TextField label="Item name" name="item_name" required defaultValue={measurement?.item_name ?? ""} />
      <TextField label="Category" name="category" defaultValue={measurement?.category ?? ""} />
      <SelectField label="Calculation type" name="calculation_type" defaultValue={measurement?.calculation_type ?? "area_length_width"}>
        {measurementCalculationTypes.map((type) => (
          <option key={type} value={type}>{formatLabel(type)}</option>
        ))}
      </SelectField>
      <SelectField label="Input unit" name="input_unit" defaultValue={measurement?.input_unit ?? "ft"}>
        {measurementUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
      </SelectField>
      <SelectField label="Output unit" name="output_unit" defaultValue={measurement?.output_unit ?? "sqft"}>
        {measurementUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
      </SelectField>
      <TextField label="Length" name="length" type="number" step="0.001" min="0" defaultValue={measurement?.length ?? ""} />
      <TextField label="Width" name="width" type="number" step="0.001" min="0" defaultValue={measurement?.width ?? ""} />
      <TextField label="Height" name="height" type="number" step="0.001" min="0" defaultValue={measurement?.height ?? ""} />
      <TextField label="Quantity" name="quantity" type="number" step="0.001" min="0" defaultValue={measurement?.quantity ?? "1"} />
      <TextField label="Nos" name="nos" type="number" step="0.001" min="0" defaultValue={measurement?.nos ?? "1"} />
      <TextField label="Wastage percent" name="wastage_percent" type="number" step="0.001" min="0" defaultValue={measurement?.wastage_percent ?? "0"} />
      <div className="md:col-span-3">
        <TextareaField label="Notes" name="notes" defaultValue={measurement?.notes ?? ""} />
      </div>
    </div>
  );
}

function DeductionFields({
  deduction,
  measurement,
}: {
  deduction?: MeasurementDeduction | null;
  measurement?: MeasurementRow | null;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <TextField label="Label" name="label" required defaultValue={deduction?.label ?? ""} />
      <SelectField label="Calculation type" name="calculation_type" defaultValue={deduction?.calculation_type ?? measurement?.calculation_type ?? "area_length_width"}>
        {measurementCalculationTypes.map((type) => (
          <option key={type} value={type}>{formatLabel(type)}</option>
        ))}
      </SelectField>
      <SelectField label="Input unit" name="input_unit" defaultValue={deduction?.input_unit ?? measurement?.input_unit ?? "ft"}>
        {measurementUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
      </SelectField>
      <SelectField label="Output unit" name="output_unit" defaultValue={deduction?.output_unit ?? measurement?.output_unit ?? "sqft"}>
        {measurementUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
      </SelectField>
      <TextField label="Length" name="length" type="number" step="0.001" min="0" defaultValue={deduction?.length ?? ""} />
      <TextField label="Width" name="width" type="number" step="0.001" min="0" defaultValue={deduction?.width ?? ""} />
      <TextField label="Height" name="height" type="number" step="0.001" min="0" defaultValue={deduction?.height ?? ""} />
      <TextField label="Quantity" name="quantity" type="number" step="0.001" min="0" defaultValue={deduction?.quantity ?? "1"} />
    </div>
  );
}

function BoqEditFields({ item }: { item: BoqItem | null }) {
  const [quantity, setQuantity] = useState(item?.quantity ?? "0");
  const [rate, setRate] = useState(item?.rate ?? "0");

  useEffect(() => {
    setQuantity(item?.quantity ?? "0");
    setRate(item?.rate ?? "0");
  }, [item]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <TextareaField label="Description" name="description" required defaultValue={item?.description ?? ""} />
      </div>
      <TextField label="Quantity" name="quantity" type="number" min="0" step="0.001" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      <SelectField label="Unit" name="unit" defaultValue={item?.unit ?? "sqft"}>
        {measurementUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
      </SelectField>
      <TextField label="Rate" name="rate" type="number" min="0" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} />
      <TextField label="Sort order" name="sort_order" type="number" defaultValue={item?.sort_order ?? 0} />
      <div className="md:col-span-2 rounded-xl border bg-slate-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Calculated amount</p>
        <p className="mt-1 text-xl font-semibold text-slate-950">{formatMoney((Number(quantity) || 0) * (Number(rate) || 0))}</p>
      </div>
    </div>
  );
}

function RoomFields({ room }: { room: Room | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField label="Room name" name="name" required defaultValue={room?.name ?? ""} />
      <TextField label="Level" name="level" defaultValue={room?.level ?? ""} />
      <TextField label="Sort order" name="sort_order" type="number" defaultValue={room?.sort_order ?? 0} />
      <div className="md:col-span-2"><TextareaField label="Notes" name="notes" defaultValue={room?.notes ?? ""} /></div>
    </div>
  );
}

function QuotationGenerateFields() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField label="Discount amount" name="discount_amount" type="number" min="0" step="0.01" defaultValue="0" />
      <TextField label="Tax percent" name="tax_percent" type="number" min="0" step="0.001" defaultValue="0" />
      <div className="md:col-span-2"><TextareaField label="Terms" name="terms" placeholder="Payment terms, validity, exclusions..." /></div>
      <div className="md:col-span-2"><TextareaField label="Notes" name="notes" placeholder="Client-facing or internal notes..." /></div>
    </div>
  );
}

function TemplatePickerModal({
  open,
  targetRoom,
  isSubmitting,
  onClose,
  onCreateRoomFromTemplate,
  onCreateMeasurementTemplates,
}: {
  open: boolean;
  targetRoom: Room | null;
  isSubmitting: boolean;
  onClose: () => void;
  onCreateRoomFromTemplate: (template: RoomTemplate) => Promise<Room | null>;
  onCreateMeasurementTemplates: (
    roomId: string,
    roomTemplateKey: RoomTemplateKey,
    templates: MeasurementTemplate[],
  ) => Promise<void>;
}) {
  const [selectedRoomTemplateKey, setSelectedRoomTemplateKey] = useState<RoomTemplateKey>(
    targetRoom ? "living_room" : roomTemplates[0].key,
  );
  const [createdRoom, setCreatedRoom] = useState<Room | null>(targetRoom);
  const [selectedMeasurementKeys, setSelectedMeasurementKeys] = useState<string[]>([]);

  const selectedRoomTemplate = roomTemplates.find((template) => template.key === selectedRoomTemplateKey) ?? roomTemplates[0];
  const measurementTemplates = getMeasurementTemplates(selectedRoomTemplateKey);
  const canCreateMeasurements = Boolean(createdRoom && measurementTemplates.length > 0 && selectedMeasurementKeys.length > 0);

  useEffect(() => {
    if (!open) {
      return;
    }

    setCreatedRoom(targetRoom);
    const inferredTemplate = roomTemplates.find(
      (template) => template.name.toLowerCase() === targetRoom?.name.toLowerCase(),
    );
    const nextTemplateKey = inferredTemplate?.key ?? roomTemplates[0].key;
    setSelectedRoomTemplateKey(nextTemplateKey);
    setSelectedMeasurementKeys(getMeasurementTemplates(nextTemplateKey).map((template) => template.key));
  }, [open, targetRoom]);

  function toggleMeasurement(templateKey: string) {
    setSelectedMeasurementKeys((currentKeys) =>
      currentKeys.includes(templateKey)
        ? currentKeys.filter((key) => key !== templateKey)
        : [...currentKeys, templateKey],
    );
  }

  async function handleCreateRoom() {
    const room = await onCreateRoomFromTemplate(selectedRoomTemplate);
    if (room) {
      setCreatedRoom(room);
      setSelectedMeasurementKeys(measurementTemplates.map((template) => template.key));
    }
  }

  async function handleCreateMeasurements() {
    if (!createdRoom) {
      return;
    }

    const selectedTemplates = measurementTemplates.filter((template) =>
      selectedMeasurementKeys.includes(template.key),
    );
    await onCreateMeasurementTemplates(createdRoom.id, selectedRoomTemplateKey, selectedTemplates);
  }

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-2xl border bg-white shadow-2xl">
        <div className="border-b p-6">
          <h2 className="text-lg font-semibold text-slate-950">Add from Template</h2>
          <p className="mt-1 text-sm text-slate-500">
            Create common room records and optional measurement rows using existing APIs.
          </p>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-6">
          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-950">Room templates</p>
                <p className="mt-1 text-sm text-slate-500">
                  Select a room type. Sort order is assigned automatically as the next room.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {roomTemplates.map((template) => (
                  <button
                    key={template.key}
                    type="button"
                    disabled={Boolean(targetRoom)}
                    onClick={() => {
                      setSelectedRoomTemplateKey(template.key);
                      setSelectedMeasurementKeys(getMeasurementTemplates(template.key).map((item) => item.key));
                    }}
                    className={cn(
                      "rounded-2xl border p-4 text-left transition",
                      selectedRoomTemplateKey === template.key
                        ? "border-blue-300 bg-blue-50 shadow-sm"
                        : "bg-white hover:border-slate-300 hover:bg-slate-50",
                      targetRoom && "cursor-not-allowed opacity-70",
                    )}
                  >
                    <p className="font-semibold text-slate-950">{template.name}</p>
                    <p className="mt-1 text-sm text-slate-500">{template.description}</p>
                  </button>
                ))}
              </div>
              <Card className="border-blue-100 bg-blue-50/70">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-slate-950">
                      {createdRoom ? `Room ready: ${createdRoom.name}` : `Create ${selectedRoomTemplate.name}`}
                    </p>
                    <p className="text-sm text-slate-500">
                      {createdRoom
                        ? "You can now add measurement template rows."
                        : "Room name, level, and sort order will be auto-filled."}
                    </p>
                  </div>
                  {!createdRoom ? (
                    <Button disabled={isSubmitting} onClick={() => void handleCreateRoom()}>
                      {isSubmitting ? "Creating..." : "Create room"}
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-950">Measurement rows</p>
                <p className="mt-1 text-sm text-slate-500">
                  Select one or more rows. Dimensions stay empty so they can be edited later.
                </p>
              </div>
              {measurementTemplates.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="p-6 text-sm text-slate-500">
                    No measurement template rows are defined for this room type yet.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {measurementTemplates.map((template) => (
                    <label
                      key={template.key}
                      className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedMeasurementKeys.includes(template.key)}
                        onChange={() => toggleMeasurement(template.key)}
                        className="mt-1 h-4 w-4"
                      />
                      <span>
                        <span className="block font-medium text-slate-950">{template.item_name}</span>
                        <span className="text-sm text-slate-500">
                          {template.category} - ft to sqft - area length x width
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              <Button className="w-full" disabled={!canCreateMeasurements || isSubmitting} onClick={() => void handleCreateMeasurements()}>
                {isSubmitting ? "Creating rows..." : "Create selected measurement rows"}
              </Button>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ProjectWorkspaceModals({
  roomModalMode,
  measurementModalMode,
  deductionModalMode,
  isQuotationModalOpen,
  isBulkMeasurementModalOpen,
  isTemplateModalOpen,
  templateTargetRoom,
  project,
  rooms,
  selectedRoomId,
  editingRoom,
  editingDeduction,
  editingBoqItem,
  selectedMeasurement,
  isSubmitting,
  isTemplateSubmitting,
  isBulkMeasurementSubmitting,
  isGeneratingQuotation,
  onRoomClose,
  onMeasurementClose,
  onDeductionClose,
  onBoqClose,
  onQuotationClose,
  onTemplateClose,
  onBulkMeasurementClose,
  onRoomSubmit,
  onMeasurementSubmit,
  onDeductionSubmit,
  onBoqSubmit,
  onQuotationSubmit,
  onCreateRoomFromTemplate,
  onCreateMeasurementTemplates,
  onCreateBulkMeasurements,
}: ProjectWorkspaceModalsProps) {
  return (
    <>
      <ProjectBulkMeasurementModal
        open={isBulkMeasurementModalOpen}
        project={project}
        rooms={rooms}
        selectedRoomId={selectedRoomId}
        isSubmitting={isBulkMeasurementSubmitting}
        onClose={onBulkMeasurementClose}
        onCreateAll={onCreateBulkMeasurements}
      />

      <TemplatePickerModal
        open={isTemplateModalOpen}
        targetRoom={templateTargetRoom}
        isSubmitting={isTemplateSubmitting}
        onClose={onTemplateClose}
        onCreateRoomFromTemplate={onCreateRoomFromTemplate}
        onCreateMeasurementTemplates={onCreateMeasurementTemplates}
      />

      <FormModal open={roomModalMode !== null} title={roomModalMode === "edit" ? "Edit room" : "Add room"} description="Rooms organize measurement rows inside this project." submitLabel={roomModalMode === "edit" ? "Save room" : "Add room"} isSubmitting={isSubmitting} onClose={onRoomClose} onSubmit={onRoomSubmit}>
        <RoomFields room={editingRoom} />
      </FormModal>

      <FormModal open={measurementModalMode !== null} title={measurementModalMode === "edit" ? "Edit measurement" : "Add measurement"} description="Calculated quantities are saved by the backend measurement engine." submitLabel={measurementModalMode === "edit" ? "Save measurement" : "Add measurement"} isSubmitting={isSubmitting} onClose={onMeasurementClose} onSubmit={onMeasurementSubmit}>
        <MeasurementFields measurement={measurementModalMode === "edit" ? selectedMeasurement : null} />
      </FormModal>

      <FormModal open={deductionModalMode !== null} title={deductionModalMode === "edit" ? "Edit deduction" : "Add deduction"} description="Deduction changes recalculate the selected measurement row." submitLabel={deductionModalMode === "edit" ? "Save deduction" : "Add deduction"} isSubmitting={isSubmitting} onClose={onDeductionClose} onSubmit={onDeductionSubmit}>
        <DeductionFields deduction={deductionModalMode === "edit" ? editingDeduction : null} measurement={selectedMeasurement} />
      </FormModal>

      <FormModal open={editingBoqItem !== null} title="Edit BOQ item" description="The backend recalculates amount when quantity or rate changes." submitLabel="Save BOQ item" isSubmitting={isSubmitting} onClose={onBoqClose} onSubmit={onBoqSubmit}>
        <BoqEditFields item={editingBoqItem} />
      </FormModal>

      <FormModal open={isQuotationModalOpen} title="Generate quotation" description="Creates the next quotation version from current BOQ items." submitLabel="Generate quotation" isSubmitting={isSubmitting || isGeneratingQuotation} onClose={onQuotationClose} onSubmit={onQuotationSubmit}>
        <QuotationGenerateFields />
      </FormModal>
    </>
  );
}
