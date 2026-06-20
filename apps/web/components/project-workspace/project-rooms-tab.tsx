import { Plus } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
        <DataTable columns={columns} data={rooms} getRowKey={(room) => room.id} />
      )}
    </div>
  );
}
