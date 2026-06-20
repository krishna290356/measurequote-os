"use client";

import { useEffect, useState, type FormEvent } from "react";

import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormModal } from "@/components/form-modal";
import { TextareaField, TextField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCompany } from "@/components/company-provider";
import { masterDataApi, type Client, type ClientPayload } from "@/lib/master-data-api";

function optionalValue(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export default function ClientsPage() {
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  async function loadClients() {
    if (!selectedCompanyId) {
      setClients([]);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const nextClients = await masterDataApi.clients.list(selectedCompanyId);
      setClients(nextClients);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load clients.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadClients();
  }, [selectedCompanyId]);

  function openCreateModal() {
    setEditingClient(null);
    setModalMode("create");
  }

  function openEditModal(client: Client) {
    setEditingClient(client);
    setModalMode("edit");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const payload: ClientPayload = {
      name: String(formData.get("name") ?? "").trim(),
      email: optionalValue(formData.get("email")),
      phone: optionalValue(formData.get("phone")),
      billing_address: optionalValue(formData.get("billing_address")),
      notes: optionalValue(formData.get("notes")),
    };

    setIsSubmitting(true);
    setError(null);
    try {
      if (modalMode === "edit" && editingClient) {
        await masterDataApi.clients.update(selectedCompanyId, editingClient.id, payload);
      } else {
        await masterDataApi.clients.create(selectedCompanyId, payload);
      }
      setModalMode(null);
      setEditingClient(null);
      await loadClients();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to save client.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function archiveClient(client: Client) {
    if (!selectedCompanyId || client.archived_at) {
      return;
    }

    setError(null);
    try {
      await masterDataApi.clients.archive(selectedCompanyId, client.id);
      await loadClients();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to archive client.");
    }
  }

  const columns: DataTableColumn<Client>[] = [
    {
      header: "Client",
      cell: (client) => (
        <div>
          <p className="font-medium text-slate-950">{client.name}</p>
          <p className="text-sm text-slate-500">{client.billing_address ?? "No billing address"}</p>
        </div>
      ),
    },
    { header: "Phone", cell: (client) => client.phone ?? "-" },
    { header: "Email", cell: (client) => client.email ?? "-" },
    {
      header: "Status",
      cell: (client) =>
        client.archived_at ? (
          <Badge className="bg-slate-100 text-slate-500">Archived</Badge>
        ) : (
          <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Active</Badge>
        ),
    },
    {
      header: "Actions",
      className: "text-right",
      cell: (client) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => openEditModal(client)}>
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={Boolean(client.archived_at)}
            onClick={() => {
              void archiveClient(client);
            }}
          >
            Archive
          </Button>
        </div>
      ),
    },
  ];

  const modalTitle = modalMode === "edit" ? "Edit client" : "Create client";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clients"
        title="Client management"
        description="List, create, edit, and archive clients using the FastAPI master data endpoints."
        action="Add client"
        onAction={openCreateModal}
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Create or seed a company before adding clients."
          action="Open settings"
        />
      ) : null}
      {isLoading || isCompanyLoading ? <LoadingState label="Loading clients..." /> : null}
      {error ? <ErrorState message={error} onRetry={loadClients} /> : null}
      {!isLoading && selectedCompanyId && clients.length === 0 ? (
        <EmptyState
          title="No clients yet"
          description="Create your first client to start a project."
          action="Add client"
          onAction={openCreateModal}
        />
      ) : null}
      {!isLoading && clients.length > 0 ? (
        <DataTable columns={columns} data={clients} getRowKey={(client) => client.id} />
      ) : null}

      <FormModal
        open={modalMode !== null}
        title={modalTitle}
        description="Client details are saved directly to the backend."
        submitLabel={modalMode === "edit" ? "Save changes" : "Create client"}
        isSubmitting={isSubmitting}
        onClose={() => setModalMode(null)}
        onSubmit={handleSubmit}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Name" name="name" required defaultValue={editingClient?.name ?? ""} />
          <TextField label="Phone" name="phone" defaultValue={editingClient?.phone ?? ""} />
          <TextField label="Email" name="email" type="email" defaultValue={editingClient?.email ?? ""} />
          <TextField
            label="Billing address"
            name="billing_address"
            defaultValue={editingClient?.billing_address ?? ""}
          />
          <div className="md:col-span-2">
            <TextareaField label="Notes" name="notes" defaultValue={editingClient?.notes ?? ""} />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
