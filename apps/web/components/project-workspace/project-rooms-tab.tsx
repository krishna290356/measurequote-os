import { Plus } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { shortDate } from "@/components/project-workspace/project-workspace-utils";
import type { Room } from "@/lib/master-data-api";

export function ProjectRoomsTab({
  rooms,
  columns,
  onCreate,
  onCreateFromTemplate,
}: {
  rooms: Room[];
  columns: DataTableColumn<Room>[];
  onCreate: () => void;
  onCreateFromTemplate: () => void;
}) {
  const actionsColumn = columns.find((column) => column.header.toLowerCase() === "actions");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Rooms</CardTitle>
            <CardDescription>Manage room records scoped to this project.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onCreateFromTemplate}>Add from Template</Button>
            <Button onClick={onCreate}><Plus className="mr-2 h-4 w-4" />Add Room</Button>
          </div>
        </CardHeader>
      </Card>
      {rooms.length === 0 ? (
        <EmptyState title="No rooms yet" description="Create rooms before capturing measurements." action="Add from Template" onAction={onCreateFromTemplate} />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-950/[0.03]"
              >
                <div className="grid grid-cols-[minmax(0,1.25fr)_auto_auto_auto] items-center gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-950">{room.name}</p>
                    {room.notes ? (
                      <p className="truncate text-xs text-slate-500">{room.notes}</p>
                    ) : null}
                  </div>
                  <p className="whitespace-nowrap text-xs text-slate-600">
                    {room.level ? `Level ${room.level}` : "Level -"}
                  </p>
                  <p className="whitespace-nowrap text-xs text-slate-600">Sort {room.sort_order}</p>
                  <p className="whitespace-nowrap text-xs text-slate-500">{shortDate(room.updated_at)}</p>
                </div>
                {actionsColumn?.cell ? (
                  <div className="mt-2 border-t border-slate-100 pt-2 [&>div]:justify-start [&_button]:h-8 [&_button]:px-3 [&_button]:text-xs">
                    {actionsColumn.cell(room)}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="hidden md:block">
            <DataTable columns={columns} data={rooms} getRowKey={(room) => room.id} />
          </div>
        </>
      )}
    </div>
  );
}
