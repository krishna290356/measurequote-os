"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { boqApi, type BoqItem, type BoqItemPayload } from "@/lib/boq-api";
import { measurementUnits, type MeasurementUnit } from "@/lib/measurement-api";
import { masterDataApi, type Project } from "@/lib/master-data-api";
import { useCompany } from "@/components/company-provider";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormModal } from "@/components/form-modal";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const selectedBoqProjectKey = "measurequote:selected-boq-project-id";

function decimalValue(value: FormDataEntryValue | null, fallback = "0") {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
}

function formatMoney(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatQuantity(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  }).format(Number(value) || 0);
}

function BoqMetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
        <p className="mt-1 text-sm text-slate-500">{hint}</p>
      </CardContent>
    </Card>
  );
}

function BoqEditFields({ item }: { item: BoqItem | null }) {
  const [quantity, setQuantity] = useState(item?.quantity ?? "0");
  const [rate, setRate] = useState(item?.rate ?? "0");
  const calculatedAmount = (Number(quantity) || 0) * (Number(rate) || 0);

  useEffect(() => {
    setQuantity(item?.quantity ?? "0");
    setRate(item?.rate ?? "0");
  }, [item]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <TextareaField
          label="Description"
          name="description"
          required
          defaultValue={item?.description ?? ""}
        />
      </div>
      <TextField
        label="Quantity"
        name="quantity"
        type="number"
        min="0"
        step="0.001"
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
      />
      <SelectField label="Unit" name="unit" defaultValue={item?.unit ?? "sqft"}>
        {measurementUnits.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Rate"
        name="rate"
        type="number"
        min="0"
        step="0.01"
        value={rate}
        onChange={(event) => setRate(event.target.value)}
      />
      <TextField
        label="Sort order"
        name="sort_order"
        type="number"
        defaultValue={item?.sort_order ?? 0}
      />
      <div className="md:col-span-2 rounded-xl border bg-slate-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Calculated amount
        </p>
        <p className="mt-1 text-xl font-semibold text-slate-950">
          {formatMoney(calculatedAmount)}
        </p>
        <p className="mt-1 text-sm text-slate-500">Amount = quantity x rate</p>
      </div>
    </div>
  );
}

export default function BoqPage() {
  const { selectedCompanyId, selectedCompany, isLoading: isCompanyLoading, error: companyError } =
    useCompany();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [boqItems, setBoqItems] = useState<BoqItem[]>([]);
  const [editingItem, setEditingItem] = useState<BoqItem | null>(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isLoadingBoq, setIsLoadingBoq] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const totals = useMemo(() => {
    return boqItems.reduce(
      (summary, item) => ({
        lines: summary.lines + 1,
        quantity: summary.quantity + (Number(item.quantity) || 0),
        amount: summary.amount + (Number(item.amount) || 0),
      }),
      { lines: 0, quantity: 0, amount: 0 },
    );
  }, [boqItems]);

  async function loadProjects() {
    if (!selectedCompanyId) {
      setProjects([]);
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

  async function loadBoqItems(projectId = selectedProjectId) {
    if (!selectedCompanyId || !projectId) {
      setBoqItems([]);
      return;
    }

    setIsLoadingBoq(true);
    setError(null);
    try {
      const nextItems = await boqApi.list(selectedCompanyId, projectId);
      setBoqItems(nextItems);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load BOQ items.");
    } finally {
      setIsLoadingBoq(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, [selectedCompanyId]);

  useEffect(() => {
    void loadBoqItems();
  }, [selectedCompanyId, selectedProjectId]);

  function handleProjectChange(projectId: string) {
    setSelectedProjectId(projectId);
    setBoqItems([]);
    setSuccessMessage(null);
    setInfoMessage(null);
    window.localStorage.setItem(selectedBoqProjectKey, projectId);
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
      await loadBoqItems(selectedProjectId);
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

  async function openEditModal(item: BoqItem) {
    if (!selectedCompanyId || !selectedProjectId) {
      return;
    }

    setError(null);
    try {
      const latestItem = await boqApi.get(selectedCompanyId, selectedProjectId, item.id);
      setEditingItem(latestItem);
      setIsEditOpen(true);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load BOQ item.");
    }
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !selectedProjectId || !editingItem) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const payload: BoqItemPayload = {
      description: String(formData.get("description") ?? "").trim(),
      quantity: decimalValue(formData.get("quantity"), "0"),
      unit: String(formData.get("unit") ?? editingItem.unit) as MeasurementUnit,
      rate: decimalValue(formData.get("rate"), "0"),
      sort_order: Number(formData.get("sort_order") ?? editingItem.sort_order),
    };

    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await boqApi.update(selectedCompanyId, selectedProjectId, editingItem.id, payload);
      setIsEditOpen(false);
      setEditingItem(null);
      setSuccessMessage("BOQ item updated. Amount was recalculated by the backend.");
      await loadBoqItems(selectedProjectId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to update BOQ item.");
    } finally {
      setIsSubmitting(false);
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
      await loadBoqItems(selectedProjectId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete BOQ item.");
    }
  }

  const columns: DataTableColumn<BoqItem>[] = [
    {
      header: "Description",
      cell: (item) => (
        <div>
          <p className="font-medium text-slate-950">{item.description}</p>
          <p className="text-xs text-slate-500">
            {item.source_measurement_row_id ? "Generated from measurement" : "Manual BOQ item"}
          </p>
        </div>
      ),
    },
    { header: "Quantity", className: "text-right", cell: (item) => formatQuantity(item.quantity) },
    { header: "Unit", cell: (item) => item.unit },
    { header: "Rate", className: "text-right", cell: (item) => formatMoney(item.rate) },
    { header: "Amount", className: "text-right font-semibold", cell: (item) => formatMoney(item.amount) },
    { header: "Sort", className: "text-right", cell: (item) => item.sort_order },
    {
      header: "Actions",
      className: "text-right",
      cell: (item) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void openEditModal(item);
            }}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void deleteBoqItem(item);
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
        eyebrow="BOQ"
        title="Bill of quantities"
        description="Generate BOQ lines from measurements, edit commercial values, and prepare for quotation creation."
        action="Generate BOQ"
        onAction={generateBoq}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={() => loadBoqItems()} /> : null}
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-4 text-sm font-medium text-emerald-800">
            {successMessage}
          </CardContent>
        </Card>
      ) : null}
      {infoMessage ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4 text-sm font-medium text-amber-800">
            {infoMessage}
          </CardContent>
        </Card>
      ) : null}

      <Card>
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
        <Card>
          <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle>{selectedProject.name}</CardTitle>
              <CardDescription>
                Company: {selectedCompany?.name ?? "Selected company"} - BOQ scoped to this project.
              </CardDescription>
            </div>
            <StatusBadge status={selectedProject.status} />
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <BoqMetricCard
          label="BOQ lines"
          value={String(totals.lines)}
          hint="Total listed BOQ items"
        />
        <BoqMetricCard
          label="Total quantity"
          value={formatQuantity(totals.quantity)}
          hint="Numeric total across units"
        />
        <BoqMetricCard
          label="Total BOQ amount"
          value={formatMoney(totals.amount)}
          hint="Sum of quantity x rate"
        />
      </div>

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
      {isCompanyLoading || isLoadingProjects || isLoadingBoq ? (
        <LoadingState label="Loading BOQ items..." />
      ) : null}
      {!isLoadingBoq && selectedProjectId && boqItems.length === 0 ? (
        <EmptyState
          title="No BOQ items yet"
          description="Generate BOQ from measurements. If no rows appear, add measurements to this project first."
          action="Generate BOQ"
          onAction={generateBoq}
        />
      ) : null}
      {!isLoadingBoq && boqItems.length > 0 ? (
        <DataTable columns={columns} data={boqItems} getRowKey={(item) => item.id} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Quotation handoff</CardTitle>
          <CardDescription>
            Quotation UI is intentionally deferred. This button only opens the quotation area for the next phase.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-950">Ready for quotation generation</p>
            <p className="text-sm text-slate-500">
              Review quantities, units, rates, and sort order before moving forward.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/quotations">Generate Quotation</Link>
          </Button>
        </CardContent>
      </Card>

      <FormModal
        open={isEditOpen}
        title="Edit BOQ item"
        description="The backend recalculates amount whenever quantity or rate changes."
        submitLabel="Save BOQ item"
        isSubmitting={isSubmitting}
        onClose={() => {
          setIsEditOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleEditSubmit}
      >
        <BoqEditFields item={editingItem} />
        {editingItem?.source_measurement_row_id ? (
          <div className="mt-4">
            <Badge className="border-blue-200 bg-blue-50 text-blue-700">
              Linked to source measurement
            </Badge>
          </div>
        ) : null}
      </FormModal>
    </div>
  );
}
