import type { BoqItem, BoqItemPayload } from "@/lib/boq-api";
import type {
  MeasurementCalculationType,
  MeasurementDeductionPayload,
  MeasurementPayload,
  MeasurementRow,
  MeasurementUnit,
} from "@/lib/measurement-api";
import type { RoomPayload } from "@/lib/master-data-api";
import type { QuotationGeneratePayload } from "@/lib/quotation-api";
import type { WorkspaceTabConfig } from "@/components/project-workspace/project-workspace-types";

export const workspaceTabs: WorkspaceTabConfig[] = [
  { id: "overview", label: "Overview" },
  { id: "rooms", label: "Rooms" },
  { id: "measurements", label: "Measurements" },
  { id: "boq", label: "BOQ" },
  { id: "quotations", label: "Quotations" },
  { id: "documents", label: "Documents" },
];

export function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export function decimalValue(value: FormDataEntryValue | null, fallback = "0") {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
}

export function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function shortDate(value?: string | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));
}

export function latestByDate<T extends { created_at: string; updated_at?: string }>(items: T[]) {
  return [...items].sort(
    (first, second) =>
      new Date(second.updated_at ?? second.created_at).getTime() -
      new Date(first.updated_at ?? first.created_at).getTime(),
  )[0];
}

export function buildRoomPayload(form: HTMLFormElement): RoomPayload {
  const formData = new FormData(form);
  return {
    name: String(formData.get("name") ?? "").trim(),
    level: optionalValue(formData.get("level")),
    sort_order: Number(formData.get("sort_order") ?? 0),
    notes: optionalValue(formData.get("notes")),
  };
}

export function buildMeasurementPayload(form: HTMLFormElement): MeasurementPayload {
  const formData = new FormData(form);
  return {
    item_name: String(formData.get("item_name") ?? "").trim(),
    category: optionalValue(formData.get("category")),
    input_unit: String(formData.get("input_unit") ?? "ft") as MeasurementUnit,
    output_unit: String(formData.get("output_unit") ?? "sqft") as MeasurementUnit,
    calculation_type: String(
      formData.get("calculation_type") ?? "area_length_width",
    ) as MeasurementCalculationType,
    length: optionalValue(formData.get("length")),
    width: optionalValue(formData.get("width")),
    height: optionalValue(formData.get("height")),
    quantity: decimalValue(formData.get("quantity"), "1"),
    nos: decimalValue(formData.get("nos"), "1"),
    wastage_percent: decimalValue(formData.get("wastage_percent"), "0"),
    notes: optionalValue(formData.get("notes")),
  };
}

export function measurementRowToPayload(
  measurement: MeasurementRow,
  itemName = `${measurement.item_name} Copy`,
): MeasurementPayload {
  return {
    item_name: itemName,
    category: measurement.category,
    input_unit: measurement.input_unit,
    output_unit: measurement.output_unit,
    calculation_type: measurement.calculation_type,
    length: measurement.length,
    width: measurement.width,
    height: measurement.height,
    quantity: measurement.quantity,
    nos: measurement.nos,
    wastage_percent: measurement.wastage_percent,
    notes: measurement.notes,
  };
}

export function formatMeasurementClipboardText(measurement: MeasurementRow, roomName: string) {
  return [
    `Item: ${measurement.item_name}`,
    `Room: ${roomName}`,
    `Length: ${measurement.length ?? "-"}`,
    `Width: ${measurement.width ?? "-"}`,
    `Height: ${measurement.height ?? "-"}`,
    `Qty: ${measurement.quantity}`,
    `Nos: ${measurement.nos}`,
    `Wastage: ${measurement.wastage_percent}%`,
    `Final Quantity: ${measurement.final_quantity} ${measurement.output_unit}`,
  ].join("\n");
}

export function buildDeductionPayload(
  form: HTMLFormElement,
  measurement?: MeasurementRow | null,
): MeasurementDeductionPayload {
  const formData = new FormData(form);
  return {
    label: String(formData.get("label") ?? "").trim(),
    input_unit: String(formData.get("input_unit") ?? measurement?.input_unit ?? "ft") as MeasurementUnit,
    output_unit: String(formData.get("output_unit") ?? measurement?.output_unit ?? "sqft") as MeasurementUnit,
    calculation_type: String(
      formData.get("calculation_type") ?? measurement?.calculation_type ?? "area_length_width",
    ) as MeasurementCalculationType,
    length: optionalValue(formData.get("length")),
    width: optionalValue(formData.get("width")),
    height: optionalValue(formData.get("height")),
    quantity: decimalValue(formData.get("quantity"), "1"),
  };
}

export function buildBoqPayload(form: HTMLFormElement, item: BoqItem): BoqItemPayload {
  const formData = new FormData(form);
  return {
    description: String(formData.get("description") ?? "").trim(),
    quantity: decimalValue(formData.get("quantity"), "0"),
    unit: String(formData.get("unit") ?? item.unit) as MeasurementUnit,
    rate: decimalValue(formData.get("rate"), "0"),
    sort_order: Number(formData.get("sort_order") ?? item.sort_order),
  };
}

export function buildQuotationPayload(form: HTMLFormElement): QuotationGeneratePayload {
  const formData = new FormData(form);
  return {
    discount_amount: decimalValue(formData.get("discount_amount"), "0"),
    tax_percent: decimalValue(formData.get("tax_percent"), "0"),
    terms: optionalValue(formData.get("terms")),
    notes: optionalValue(formData.get("notes")),
  };
}
