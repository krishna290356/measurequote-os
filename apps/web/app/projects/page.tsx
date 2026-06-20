"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { useCompany } from "@/components/company-provider";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormModal } from "@/components/form-modal";
import { SelectField, TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  masterDataApi,
  type Client,
  type Project,
  type ProjectPayload,
  type ProjectStatus,
} from "@/lib/master-data-api";

const projectStatuses: ProjectStatus[] = [
  "draft",
  "measuring",
  "quoted",
  "approved",
  "completed",
  "archived",
];

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export default function ProjectsPage() {
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  async function loadProjects() {
    if (!selectedCompanyId) {
      setProjects([]);
      setClients([]);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [nextProjects, nextClients] = await Promise.all([
        masterDataApi.projects.list(selectedCompanyId),
        masterDataApi.clients.list(selectedCompanyId),
      ]);
      setProjects(nextProjects);
      setClients(nextClients.filter((client) => !client.archived_at));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load projects.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, [selectedCompanyId]);

  const clientNameById = useMemo(
    () => new Map(clients.map((client) => [client.id, client.name])),
    [clients],
  );

  function openCreateModal() {
    setEditingProject(null);
    setModalMode("create");
  }

  function openEditModal(project: Project) {
    setEditingProject(project);
    setModalMode("edit");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const payload: ProjectPayload = {
      client_id: String(formData.get("client_id") ?? ""),
      name: String(formData.get("name") ?? "").trim(),
      project_type: optionalValue(formData.get("project_type")),
      site_address: optionalValue(formData.get("site_address")),
      status: String(formData.get("status") ?? "draft") as ProjectStatus,
      notes: optionalValue(formData.get("notes")),
    };

    setIsSubmitting(true);
    setError(null);
    try {
      if (modalMode === "edit" && editingProject) {
        await masterDataApi.projects.update(selectedCompanyId, editingProject.id, payload);
      } else {
        await masterDataApi.projects.create(selectedCompanyId, payload);
      }
      setModalMode(null);
      setEditingProject(null);
      await loadProjects();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save project.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const columns: DataTableColumn<Project>[] = [
    {
      header: "Project",
      cell: (project) => (
        <div>
          <p className="font-medium text-slate-950">{project.name}</p>
          <p className="text-sm text-slate-500">{project.project_type ?? "Interior project"}</p>
        </div>
      ),
    },
    { header: "Client", cell: (project) => clientNameById.get(project.client_id) ?? "Unknown client" },
    { header: "Site", cell: (project) => project.site_address ?? "-" },
    { header: "Status", cell: (project) => <StatusBadge status={project.status} /> },
    {
      header: "Actions",
      className: "text-right",
      cell: (project) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/projects/${project.id}`}>Open</Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEditModal(project)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  const modalTitle = modalMode === "edit" ? "Edit project" : "Create project";
  const canCreateProject = selectedCompanyId !== null && clients.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Projects"
        title="Project pipeline"
        description="List, create, and edit projects using the company-scoped FastAPI endpoints."
        action="New project"
        onAction={openCreateModal}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or seed a company before creating projects."
          action="Open settings"
        />
      ) : null}
      {isLoading || isCompanyLoading ? <LoadingState label="Loading projects..." /> : null}
      {error ? <ErrorState message={error} onRetry={loadProjects} /> : null}
      {!isLoading && selectedCompanyId && clients.length === 0 ? (
        <EmptyState
          title="Add a client first"
          description="Projects need a client. Create a client before starting a project."
          action="Go to clients"
        />
      ) : null}
      {!isLoading && selectedCompanyId && clients.length > 0 && projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create your first project to start rooms and measurements."
          action="New project"
          onAction={openCreateModal}
        />
      ) : null}
      {!isLoading && projects.length > 0 ? (
        <DataTable columns={columns} data={projects} getRowKey={(project) => project.id} />
      ) : null}

      <FormModal
        open={modalMode !== null}
        title={modalTitle}
        description="Project details are saved directly to the backend."
        submitLabel={modalMode === "edit" ? "Save changes" : "Create project"}
        isSubmitting={isSubmitting}
        onClose={() => setModalMode(null)}
        onSubmit={handleSubmit}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Client"
            name="client_id"
            required
            defaultValue={editingProject?.client_id ?? clients[0]?.id ?? ""}
          >
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </SelectField>
          <TextField label="Project name" name="name" required defaultValue={editingProject?.name ?? ""} />
          <TextField
            label="Project type"
            name="project_type"
            defaultValue={editingProject?.project_type ?? ""}
          />
          <SelectField label="Status" name="status" defaultValue={editingProject?.status ?? "draft"}>
            {projectStatuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </SelectField>
          <div className="md:col-span-2">
            <TextField
              label="Site address"
              name="site_address"
              defaultValue={editingProject?.site_address ?? ""}
            />
          </div>
          <div className="md:col-span-2">
            <TextareaField label="Notes" name="notes" defaultValue={editingProject?.notes ?? ""} />
          </div>
          {!canCreateProject ? (
            <p className="md:col-span-2 text-sm text-amber-600">
              Create an active client before saving a project.
            </p>
          ) : null}
        </div>
      </FormModal>
    </div>
  );
}
