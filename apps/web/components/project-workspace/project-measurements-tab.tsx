import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { LoadingState } from "@/components/loading-state";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { formatLabel } from "@/components/project-workspace/project-workspace-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SelectField } from "@/components/form-fields";
import type { MeasurementDeduction, MeasurementRow } from "@/lib/measurement-api";
import type { Room } from "@/lib/master-data-api";

type ProjectMeasurementsTabProps = {
  rooms: Room[];
  selectedRoomId: string;
  onRoomChange: (roomId: string) => void;
  measurements: MeasurementRow[];
  allMeasurementCount: number;
  columns: DataTableColumn<MeasurementRow>[];
  selectedMeasurement: MeasurementRow | null;
  deductions: MeasurementDeduction[];
  isLoadingDetails: boolean;
  onCreate: () => void;
  onCreateTemplateRows: () => void;
  onCreateDeduction: () => void;
  onEditDeduction: (deduction: MeasurementDeduction) => void;
  onDeleteDeduction: (deduction: MeasurementDeduction) => void | Promise<void>;
};

export function ProjectMeasurementsTab({
  rooms,
  selectedRoomId,
  onRoomChange,
  measurements,
  allMeasurementCount,
  columns,
  selectedMeasurement,
  deductions,
  isLoadingDetails,
  onCreate,
  onCreateTemplateRows,
  onCreateDeduction,
  onEditDeduction,
  onDeleteDeduction,
}: ProjectMeasurementsTabProps) {
  const deductionColumns: DataTableColumn<MeasurementDeduction>[] = [
    {
      header: "Deduction",
      cell: (deduction) => (
        <div>
          <p className="font-medium text-slate-950">{deduction.label}</p>
          <p className="text-xs text-slate-500">{formatLabel(deduction.calculation_type)}</p>
        </div>
      ),
    },
    { header: "Quantity", className: "text-right", cell: (deduction) => deduction.deduction_quantity },
    {
      header: "Actions",
      className: "text-right",
      cell: (deduction) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => onEditDeduction(deduction)}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => void onDeleteDeduction(deduction)}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_auto_auto] lg:items-end">
          <SelectField label="Room" value={selectedRoomId} onChange={(event) => onRoomChange(event.target.value)} disabled={rooms.length === 0}>
            {rooms.length === 0 ? <option value="">No rooms available</option> : rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </SelectField>
          <div className="rounded-xl border bg-slate-50 px-4 py-2 text-sm text-slate-600">{allMeasurementCount} total measurement rows</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={rooms.length === 0 || !selectedRoomId} onClick={onCreateTemplateRows}>Add Template Rows</Button>
            <Button disabled={rooms.length === 0 || !selectedRoomId} onClick={onCreate}>Add Measurement</Button>
          </div>
        </CardContent>
      </Card>
      {rooms.length === 0 ? (
        <EmptyState title="Create a room first" description="Measurements need a room in this project." action="Go to Rooms tab" />
      ) : measurements.length === 0 ? (
        <EmptyState title="No measurements in this room" description="Add rows to capture dimensions, multipliers, deductions, and wastage." action="Add measurement" onAction={onCreate} />
      ) : (
        <DataTable columns={columns} data={measurements} getRowKey={(measurement) => measurement.id} />
      )}
      {selectedMeasurement ? (
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card>
            <CardHeader>
              <CardTitle>{selectedMeasurement.item_name}</CardTitle>
              <CardDescription>{formatLabel(selectedMeasurement.calculation_type)} - {selectedMeasurement.output_unit}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <SummaryCard label="Base" value={selectedMeasurement.base_quantity} hint="Before deductions" />
              <SummaryCard label="Deductions" value={selectedMeasurement.deduction_quantity} hint="Total deducted" />
              <SummaryCard label="Final" value={selectedMeasurement.final_quantity} hint="After wastage" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Deductions</CardTitle>
                <CardDescription>Manage openings, exclusions, or manual deductions.</CardDescription>
              </div>
              <Button size="sm" onClick={onCreateDeduction}>Add Deduction</Button>
            </CardHeader>
            <CardContent>
              {isLoadingDetails ? <LoadingState label="Loading deductions..." /> : deductions.length === 0 ? (
                <EmptyState title="No deductions" description="Add a deduction to recalculate this measurement." action="Add deduction" onAction={onCreateDeduction} />
              ) : (
                <DataTable columns={deductionColumns} data={deductions} getRowKey={(deduction) => deduction.id} />
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
