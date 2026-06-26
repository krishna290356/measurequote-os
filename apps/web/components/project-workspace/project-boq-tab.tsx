import { useMemo, useState } from "react";

import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { BoqItem } from "@/lib/boq-api";
import type { MeasurementRow } from "@/lib/measurement-api";
import type { Room } from "@/lib/master-data-api";
import { formatMoney } from "@/lib/quotation-management";

type BoqRoomGroup = {
  key: string;
  roomName: string;
  items: BoqItem[];
  totalQuantity: number;
  unitLabel: string;
  subtotal: number;
  sortOrder: number;
};

function numberValue(value: string | number | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatQuantityTotal(value: number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
  }).format(value);
}

function getGroupUnit(items: BoqItem[]) {
  const units = [...new Set(items.map((item) => item.unit))];
  return units.length === 1 ? units[0] : "Mixed units";
}

export function ProjectBoqTab({
  boqItems,
  boqAmount,
  rooms,
  measurements,
  columns,
  isGenerating,
  isApplyingRate,
  onGenerate,
  onApplyRate,
  onGenerateQuotation,
}: {
  boqItems: BoqItem[];
  boqAmount: number;
  rooms: Room[];
  measurements: MeasurementRow[];
  columns: DataTableColumn<BoqItem>[];
  isGenerating: boolean;
  isApplyingRate: boolean;
  onGenerate: () => void | Promise<void>;
  onApplyRate: (items: BoqItem[], rate: string, scopeLabel: string) => Promise<void>;
  onGenerateQuotation: () => void;
}) {
  const [roomRates, setRoomRates] = useState<Record<string, string>>({});
  const [projectRate, setProjectRate] = useState("");
  const [applyingKey, setApplyingKey] = useState<string | null>(null);

  const roomGroups = useMemo<BoqRoomGroup[]>(() => {
    const roomById = new Map(rooms.map((room) => [room.id, room]));
    const measurementById = new Map(measurements.map((measurement) => [measurement.id, measurement]));
    const groups = new Map<string, BoqRoomGroup>();

    for (const item of boqItems) {
      const measurement = item.source_measurement_row_id
        ? measurementById.get(item.source_measurement_row_id)
        : null;
      const room = measurement ? roomById.get(measurement.room_id) : null;
      const groupKey = room?.id ?? "unassigned";

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          key: groupKey,
          roomName: room?.name ?? "Unassigned BOQ Items",
          items: [],
          totalQuantity: 0,
          unitLabel: "",
          subtotal: 0,
          sortOrder: room?.sort_order ?? 9999,
        });
      }

      const group = groups.get(groupKey);
      if (!group) {
        continue;
      }
      group.items.push(item);
      group.totalQuantity += numberValue(item.quantity);
      group.subtotal += numberValue(item.amount);
    }

    return [...groups.values()]
      .map((group) => ({
        ...group,
        unitLabel: getGroupUnit(group.items),
      }))
      .sort((first, second) => first.sortOrder - second.sortOrder || first.roomName.localeCompare(second.roomName));
  }, [boqItems, measurements, rooms]);

  async function applyRateToRoom(group: BoqRoomGroup) {
    const rate = roomRates[group.key]?.trim() ?? "";
    if (!rate || numberValue(rate) < 0) {
      return;
    }

    setApplyingKey(group.key);
    try {
      await onApplyRate(group.items, rate, group.roomName);
    } finally {
      setApplyingKey(null);
    }
  }

  async function applyRateToAllRooms() {
    const rate = projectRate.trim();
    if (!rate || numberValue(rate) < 0) {
      return;
    }

    setApplyingKey("all");
    try {
      await onApplyRate(boqItems, rate, "all rooms");
    } finally {
      setApplyingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Bill of Quantities</CardTitle>
            <CardDescription>{boqItems.length} lines - {formatMoney(boqAmount)} total BOQ value</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={isGenerating} onClick={() => void onGenerate()}>{isGenerating ? "Generating..." : "Generate BOQ"}</Button>
            <Button variant="outline" disabled={boqItems.length === 0} onClick={onGenerateQuotation}>Generate Quotation</Button>
          </div>
        </CardContent>
      </Card>
      {boqItems.length === 0 ? (
        <EmptyState title="No BOQ items yet" description="Generate BOQ from measurements after rows are captured." action="Generate BOQ" onAction={onGenerate} />
      ) : (
        <>
          <Card className="border-blue-100 bg-blue-50/60 shadow-none">
            <CardContent className="grid gap-4 p-5 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="text-sm font-semibold text-slate-950">Apply one rate across the project</p>
                <p className="mt-1 text-sm text-slate-500">
                  Useful when all BOQ lines should use the same pricing rate. You can still manually override individual items after applying.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-[minmax(180px,220px)_auto]">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={projectRate}
                  onChange={(event) => setProjectRate(event.target.value)}
                  placeholder="Project rate"
                  disabled={isApplyingRate}
                />
                <Button
                  variant="outline"
                  disabled={!projectRate.trim() || isApplyingRate || boqItems.length === 0}
                  onClick={() => void applyRateToAllRooms()}
                >
                  {applyingKey === "all" ? "Applying..." : "Apply rate to all rooms"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            {roomGroups.map((group) => {
              const roomRate = roomRates[group.key] ?? "";
              const isGroupApplying = applyingKey === group.key;

              return (
                <Card key={group.key} className="overflow-hidden">
                  <CardHeader className="border-b border-slate-100 bg-slate-50/80">
                    <div className="grid gap-4 xl:grid-cols-[1fr_auto] xl:items-end">
                      <div>
                        <CardTitle>{group.roomName}</CardTitle>
                        <CardDescription>
                          {group.items.length} BOQ line{group.items.length === 1 ? "" : "s"} - {formatQuantityTotal(group.totalQuantity)}
                          {group.unitLabel !== "Mixed units" ? ` ${group.unitLabel}` : ""} total quantity - {formatMoney(group.subtotal)} subtotal
                        </CardDescription>
                      </div>
                      <div className="grid gap-3 md:grid-cols-[repeat(3,minmax(150px,1fr))_auto] md:items-end">
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Quantity</p>
                          <p className="mt-1 text-sm font-semibold text-slate-950">
                            {formatQuantityTotal(group.totalQuantity)} {group.unitLabel !== "Mixed units" ? group.unitLabel : ""}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Unit</p>
                          <p className="mt-1 text-sm font-semibold text-slate-950">{group.unitLabel}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Room Subtotal</p>
                          <p className="mt-1 text-sm font-semibold text-slate-950">{formatMoney(group.subtotal)}</p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[minmax(150px,180px)_auto]">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={roomRate}
                            onChange={(event) =>
                              setRoomRates((currentRates) => ({
                                ...currentRates,
                                [group.key]: event.target.value,
                              }))
                            }
                            placeholder="Room rate"
                            disabled={isApplyingRate}
                          />
                          <Button
                            disabled={!roomRate.trim() || isApplyingRate || group.items.length === 0}
                            onClick={() => void applyRateToRoom(group)}
                          >
                            {isGroupApplying ? "Applying..." : "Apply rate to room"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <DataTable columns={columns} data={group.items} getRowKey={(item) => item.id} />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
