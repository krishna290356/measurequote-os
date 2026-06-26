import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { SelectField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { formatLabel } from "@/components/project-workspace/project-workspace-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { measurementCalculationTypes, type MeasurementDeduction, type MeasurementRow } from "@/lib/measurement-api";
import type { Room } from "@/lib/master-data-api";

type ProjectMeasurementsTabProps = {
  rooms: Room[];
  selectedRoomId: string;
  onRoomChange: (roomId: string) => void;
  roomFilter: string;
  onRoomFilterChange: (roomId: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  calculationFilter: string;
  onCalculationFilterChange: (calculationType: string) => void;
  categories: string[];
  measurements: MeasurementRow[];
  allMeasurementCount: number;
  selectedMeasurementCount: number;
  allVisibleSelected: boolean;
  isBulkBusy: boolean;
  columns: DataTableColumn<MeasurementRow>[];
  selectedMeasurement: MeasurementRow | null;
  deductions: MeasurementDeduction[];
  isLoadingDetails: boolean;
  onSelectVisible: () => void;
  onClearSelection: () => void;
  onBulkDuplicate: () => void;
  onBulkDelete: () => void;
  onCreate: () => void;
  onCreateMultiple: () => void;
  onCreateTemplateRows: () => void;
  onCreateDeduction: () => void;
  onEditDeduction: (deduction: MeasurementDeduction) => void;
  onDeleteDeduction: (deduction: MeasurementDeduction) => void | Promise<void>;
};

export function ProjectMeasurementsTab({
  rooms,
  selectedRoomId,
  onRoomChange,
  roomFilter,
  onRoomFilterChange,
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  calculationFilter,
  onCalculationFilterChange,
  categories,
  measurements,
  allMeasurementCount,
  selectedMeasurementCount,
  allVisibleSelected,
  isBulkBusy,
  columns,
  selectedMeasurement,
  deductions,
  isLoadingDetails,
  onSelectVisible,
  onClearSelection,
  onBulkDuplicate,
  onBulkDelete,
  onCreate,
  onCreateMultiple,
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
        <CardHeader>
          <CardTitle>Measurement Rows</CardTitle>
          <CardDescription>Search, filter, duplicate, and bulk-manage project measurement entries.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-4">
            <TextField
              label="Search measurements"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Item, category, or room"
            />
            <SelectField label="Room filter" value={roomFilter} onChange={(event) => onRoomFilterChange(event.target.value)} disabled={rooms.length === 0}>
              <option value="all">All rooms</option>
              {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
            </SelectField>
            <SelectField label="Category filter" value={categoryFilter} onChange={(event) => onCategoryFilterChange(event.target.value)}>
              <option value="all">All categories</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </SelectField>
            <SelectField label="Calculation filter" value={calculationFilter} onChange={(event) => onCalculationFilterChange(event.target.value)}>
              <option value="all">All calculation types</option>
              {measurementCalculationTypes.map((calculationType) => (
                <option key={calculationType} value={calculationType}>{formatLabel(calculationType)}</option>
              ))}
            </SelectField>
          </div>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
              <label className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-slate-700">Add rows to:</span>
                <select
                  value={selectedRoomId}
                  onChange={(event) => onRoomChange(event.target.value)}
                  disabled={rooms.length === 0}
                  className="h-10 w-full min-w-[220px] overflow-hidden text-ellipsis whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60 sm:w-auto"
                >
                  {rooms.length === 0 ? <option value="">No rooms available</option> : rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={rooms.length === 0 || !selectedRoomId} onClick={onCreateTemplateRows}>Add Template Rows</Button>
              <Button variant="outline" disabled={rooms.length === 0 || !selectedRoomId} onClick={onCreateMultiple}>+ Add Multiple Measurements</Button>
              <Button disabled={rooms.length === 0 || !selectedRoomId} onClick={onCreate}>Add Measurement</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-blue-100 bg-blue-50/50">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-blue-900">
            {selectedMeasurementCount > 0
              ? `${selectedMeasurementCount} measurement row${selectedMeasurementCount === 1 ? "" : "s"} selected`
              : "Select rows to duplicate or delete measurements in bulk."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={measurements.length === 0 || allVisibleSelected || isBulkBusy} onClick={onSelectVisible}>
              Select visible
            </Button>
            <Button size="sm" variant="outline" disabled={selectedMeasurementCount === 0 || isBulkBusy} onClick={onClearSelection}>
              Clear
            </Button>
            <Button size="sm" variant="outline" disabled={selectedMeasurementCount === 0 || isBulkBusy} onClick={onBulkDuplicate}>
              {isBulkBusy ? "Working..." : "Bulk duplicate"}
            </Button>
            <Button size="sm" variant="ghost" disabled={selectedMeasurementCount === 0 || isBulkBusy} onClick={onBulkDelete}>
              Bulk delete
            </Button>
          </div>
        </CardContent>
      </Card>

      {rooms.length === 0 ? (
        <EmptyState title="Create a room first" description="Measurements need a room in this project." action="Go to Rooms tab" />
      ) : !selectedRoomId ? (
        <EmptyState
          title="No room selected"
          description="Choose a room for new measurement entries before adding rows."
          action="Select first room"
          onAction={() => onRoomChange(rooms[0]?.id ?? "")}
        />
      ) : allMeasurementCount === 0 ? (
        <EmptyState title="No measurements in project" description="Add the first row to capture dimensions, multipliers, deductions, and wastage." action="Add measurement" onAction={onCreate} />
      ) : measurements.length === 0 ? (
        <EmptyState
          title="No rows matching filters"
          description="Try clearing search, room, category, or calculation filters to see more rows."
          action="Clear filters"
          onAction={() => {
            onSearchChange("");
            onRoomFilterChange("all");
            onCategoryFilterChange("all");
            onCalculationFilterChange("all");
          }}
        />
      ) : (
        <DataTable columns={columns} data={measurements} getRowKey={(measurement) => measurement.id} />
      )}
      {selectedMeasurement ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle>Deductions</CardTitle>
              <CardDescription>Manage openings, exclusions, or manual deductions for {selectedMeasurement.item_name}.</CardDescription>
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
      ) : null}
    </div>
  );
}
