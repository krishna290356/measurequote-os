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
import { shortDate } from "@/components/project-workspace/project-workspace-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { masterDataApi, type Project, type Room, type RoomPayload } from "@/lib/master-data-api";

const selectedProjectStorageKey = "measurequote:selected-rooms-project-id";

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export default function RoomsPage() {
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  async function loadProjects() {
    if (!selectedCompanyId) {
      setProjects([]);
      setSelectedProjectId("");
      setRooms([]);
      return;
    }

    setIsLoadingProjects(true);
    setError(null);
    try {
      const nextProjects = await masterDataApi.projects.list(selectedCompanyId);
      setProjects(nextProjects);
      const storedProjectId = window.localStorage.getItem(selectedProjectStorageKey);
      const preferredProject =
        nextProjects.find((project) => project.id === selectedProjectId) ??
        nextProjects.find((project) => project.id === storedProjectId) ??
        nextProjects[0];
      const nextProjectId = preferredProject?.id ?? "";
      setSelectedProjectId(nextProjectId);
      if (nextProjectId) {
        window.localStorage.setItem(selectedProjectStorageKey, nextProjectId);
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
      return;
    }

    setIsLoadingRooms(true);
    setError(null);
    try {
      const nextRooms = await masterDataApi.rooms.list(selectedCompanyId, projectId);
      setRooms(nextRooms);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load rooms.");
    } finally {
      setIsLoadingRooms(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, [selectedCompanyId]);

  useEffect(() => {
    void loadRooms();
  }, [selectedCompanyId, selectedProjectId]);

  function handleProjectChange(projectId: string) {
    setSelectedProjectId(projectId);
    window.localStorage.setItem(selectedProjectStorageKey, projectId);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || !selectedProjectId) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const payload: RoomPayload = {
      name: String(formData.get("name") ?? "").trim(),
      level: optionalValue(formData.get("level")),
      sort_order: Number(formData.get("sort_order") ?? 0),
      notes: optionalValue(formData.get("notes")),
    };

    setIsSubmitting(true);
    setError(null);
    try {
      await masterDataApi.rooms.create(selectedCompanyId, selectedProjectId, payload);
      setIsCreateOpen(false);
      await loadRooms(selectedProjectId);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to create room.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const columns: DataTableColumn<Room>[] = [
    {
      header: "Room",
      cell: (room) => (
        <div>
          <p className="font-medium text-slate-950">{room.name}</p>
          <p className="text-sm text-slate-500">{room.notes ?? "No notes"}</p>
        </div>
      ),
    },
    { header: "Level", cell: (room) => room.level ?? "-" },
    { header: "Sort order", className: "text-right", cell: (room) => room.sort_order },
    { header: "Created", cell: (room) => new Date(room.created_at).toLocaleDateString() },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rooms"
        title="Project rooms"
        description="Select a project, list its rooms, and create room records for later measurements."
        action="Add room"
        onAction={() => setIsCreateOpen(true)}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={() => loadRooms()} /> : null}

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-end md:justify-between">
          <div className="w-full max-w-xl">
            <SelectField
              label="Selected project"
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
          </div>
          <Button
            onClick={() => setIsCreateOpen(true)}
            disabled={!selectedCompanyId || !selectedProjectId}
          >
            Add room
          </Button>
        </CardContent>
      </Card>

      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or seed a company before managing rooms."
          action="Open settings"
        />
      ) : null}
      {isCompanyLoading || isLoadingProjects || isLoadingRooms ? (
        <LoadingState label="Loading rooms..." />
      ) : null}
      {!isLoadingProjects && selectedCompanyId && projects.length === 0 ? (
        <EmptyState
          title="Create a project first"
          description="Rooms belong to projects, so create a project before adding room records."
          action="Go to projects"
        />
      ) : null}
      {!isLoadingRooms && selectedProject && rooms.length === 0 ? (
        <EmptyState
          title="No rooms yet"
          description={`Add the first room for ${selectedProject.name}.`}
          action="Add room"
          onAction={() => setIsCreateOpen(true)}
        />
      ) : null}
      {!isLoadingRooms && rooms.length > 0 ? (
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
              </div>
            ))}
          </div>
          <div className="hidden md:block">
            <DataTable columns={columns} data={rooms} getRowKey={(room) => room.id} />
          </div>
        </>
      ) : null}

      <FormModal
        open={isCreateOpen}
        title="Create room"
        description="Rooms are saved under the selected project."
        submitLabel="Create room"
        isSubmitting={isSubmitting}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleSubmit}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Room name" name="name" required />
          <TextField label="Level" name="level" placeholder="Ground floor" />
          <TextField label="Sort order" name="sort_order" type="number" defaultValue={0} />
          <div className="md:col-span-2">
            <TextareaField label="Notes" name="notes" />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
