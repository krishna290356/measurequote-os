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
import { Card, CardContent } from "@/components/ui/card";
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
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

  function openDeleteModal(project: Project) {
    setError(null);
    setSuccessMessage(null);
    setDeletingProject(project);
  }

  function closeDeleteModal() {
    if (!isDeleting) {
      setDeletingProject(null);
    }
  }

  async function confirmDeleteProject() {
    if (!selectedCompanyId || !deletingProject) {
      return;
    }

    const projectName = deletingProject.name;
    setIsDeleting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await masterDataApi.projects.delete(selectedCompanyId, deletingProject.id);
      setProjects((currentProjects) =>
        currentProjects.filter((project) => project.id !== deletingProject.id),
      );
      setDeletingProject(null);
      setSuccessMessage(`Deleted project "${projectName}".`);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete project.");
    } finally {
      setIsDeleting(false);
    }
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
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => openDeleteModal(project)}
          >
            Delete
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
        description="Create and manage interior projects from measurement to quotation."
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
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50 shadow-none">
          <CardContent className="py-3 text-sm font-medium text-emerald-700">
            {successMessage}
          </CardContent>
        </Card>
      ) : null}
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
        <>
          <div className="space-y-2 md:hidden">
            {projects.map((project) => (
              <div
                key={project.id}
                className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-950/[0.03]"
              >
                <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1fr)_auto] items-center gap-2">
                  <p className="min-w-0 truncate text-sm font-semibold text-slate-950">
                    {project.name}
                  </p>
                  <p className="min-w-0 truncate text-xs text-slate-600">
                    {clientNameById.get(project.client_id) ?? "Unknown client"}
                  </p>
                  <p className="min-w-0 truncate text-xs text-slate-500">
                    {project.site_address ?? "-"}
                  </p>
                  <StatusBadge status={project.status} />
                </div>
                <div className="mt-2 flex items-center gap-2 border-t border-slate-100 pt-2">
                  <Button variant="outline" size="sm" className="h-8 flex-1 px-2 text-xs" asChild>
                    <Link href={`/projects/${project.id}`}>Open</Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 flex-1 px-2 text-xs"
                    onClick={() => openEditModal(project)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 flex-1 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => openDeleteModal(project)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block">
            <DataTable columns={columns} data={projects} getRowKey={(project) => project.id} />
          </div>
        </>
      ) : null}

      <FormModal
        open={modalMode !== null}
        title={modalTitle}
        description="Capture project scope, client, site details, and current stage."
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

      {deletingProject ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20">
            <div className="border-b border-slate-100 bg-gradient-to-br from-white to-red-50 p-6">
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-950">
                Delete project?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                This action cannot be undone. Deleting this project may remove related rooms,
                measurements, BOQ items, quotations, PDFs, and documents.
              </p>
            </div>
            <div className="flex flex-col-reverse gap-3 bg-slate-50/80 px-6 py-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={closeDeleteModal} disabled={isDeleting}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void confirmDeleteProject()}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete Project"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
