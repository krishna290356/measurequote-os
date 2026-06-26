"use client";

import { useMemo, useState, type FormEvent } from "react";

import { EmptyState } from "@/components/empty-state";
import { SelectField, TextareaField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  fetchProjectDocumentBlob,
  projectDocumentTypes,
  type ProjectDocument,
  type ProjectDocumentType,
} from "@/lib/project-documents";
import { cn } from "@/lib/utils";

type ProjectDocumentsTabProps = {
  documents: ProjectDocument[];
  isLoading: boolean;
  isUploading: boolean;
  uploadProgress: number;
  onUpload: (
    file: File,
    documentType: ProjectDocumentType,
    notes: string | null,
    onProgress: (progress: number) => void,
  ) => Promise<void>;
  onDownload: (document: ProjectDocument) => Promise<void>;
  onDelete: (document: ProjectDocument) => Promise<void>;
};

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function documentIcon(document: ProjectDocument) {
  if (document.mime_type.startsWith("image/")) return "📷";
  if (document.mime_type === "application/pdf") return "📄";
  if (document.document_type.includes("Drawing")) return "📐";
  return "📎";
}

function canPreviewInline(document: ProjectDocument) {
  return document.mime_type.startsWith("image/") || document.mime_type === "application/pdf";
}

function ProjectDocumentSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="h-40 animate-pulse rounded-2xl bg-slate-100" />
      ))}
    </div>
  );
}

export function ProjectDocumentsTab({
  documents,
  isLoading,
  isUploading,
  uploadProgress,
  onUpload,
  onDownload,
  onDelete,
}: ProjectDocumentsTabProps) {
  const [search, setSearch] = useState("");
  const [documentTypeFilter, setDocumentTypeFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDocumentType, setSelectedDocumentType] = useState<ProjectDocumentType>("Floor Plan");
  const [notes, setNotes] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<ProjectDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const filteredDocuments = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return documents
      .filter((document) => {
        const matchesType = documentTypeFilter === "all" || document.document_type === documentTypeFilter;
        const searchText = [
          document.document_name,
          document.document_type,
          document.notes ?? "",
        ].join(" ").toLowerCase();
        const matchesSearch = normalizedSearch.length === 0 || searchText.includes(normalizedSearch);
        return matchesType && matchesSearch;
      })
      .sort((first, second) =>
        sortOrder === "oldest"
          ? new Date(first.created_at).getTime() - new Date(second.created_at).getTime()
          : new Date(second.created_at).getTime() - new Date(first.created_at).getTime(),
      );
  }, [documentTypeFilter, documents, search, sortOrder]);

  function handleFile(file: File | null) {
    setLocalError(null);
    setSelectedFile(file);
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setLocalError("Select or drop a document before uploading.");
      return;
    }

    try {
      await onUpload(selectedFile, selectedDocumentType, notes.trim() || null, () => undefined);
      setSelectedFile(null);
      setNotes("");
    } catch (caughtError) {
      setLocalError(caughtError instanceof Error ? caughtError.message : "Unable to upload document.");
    }
  }

  async function openPreview(document: ProjectDocument) {
    setLocalError(null);
    if (!canPreviewInline(document)) {
      await onDownload(document);
      return;
    }

    setIsPreviewLoading(true);
    const previewWindow = document.mime_type === "application/pdf"
      ? window.open("", "_blank")
      : null;
    try {
      const blob = await fetchProjectDocumentBlob(document);
      const url = URL.createObjectURL(blob);
      if (document.mime_type === "application/pdf") {
        if (previewWindow) {
          previewWindow.location.href = url;
        } else {
          window.open(url, "_blank", "noopener,noreferrer");
        }
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      } else {
        if (previewUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(previewUrl);
        }
        setPreviewDocument(document);
        setPreviewUrl(url);
      }
    } catch (caughtError) {
      setLocalError(caughtError instanceof Error ? caughtError.message : "Unable to preview document.");
    } finally {
      setIsPreviewLoading(false);
    }
  }

  function closePreview() {
    if (previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewDocument(null);
    setPreviewUrl(null);
  }

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <CardTitle>Project Documents</CardTitle>
            <CardDescription>Centralize plans, photos, approvals, drawings, and project files.</CardDescription>
          </div>
          <Button
            variant="outline"
            onClick={() => window.document.getElementById("project-document-file")?.click()}
          >
            + Upload Document
          </Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
            <div
              className={cn(
                "rounded-2xl border border-dashed bg-white p-6 text-center transition",
                isDragging ? "border-blue-400 bg-blue-50" : "border-slate-300",
              )}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                handleFile(event.dataTransfer.files[0] ?? null);
              }}
            >
              <input
                id="project-document-file"
                type="file"
                className="hidden"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.dwg,application/pdf,image/png,image/jpeg,image/webp"
                onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
              />
              <p className="text-sm font-semibold text-slate-950">
                {selectedFile ? selectedFile.name : "Drag and drop a document here"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Supports PDF, PNG, JPG, JPEG, WEBP, DOCX, XLSX, and DWG exports.
              </p>
              {selectedFile ? (
                <p className="mt-2 text-xs text-slate-500">{formatFileSize(selectedFile.size)}</p>
              ) : null}
            </div>
            <div className="grid gap-4 md:grid-cols-[240px_1fr_auto] md:items-end">
              <SelectField
                label="Document type"
                value={selectedDocumentType}
                onChange={(event) => setSelectedDocumentType(event.target.value as ProjectDocumentType)}
              >
                {projectDocumentTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </SelectField>
              <TextareaField
                label="Notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional context, approval details, or drawing revision"
                className="min-h-10"
              />
              <Button type="submit" disabled={!selectedFile || isUploading}>
                {isUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
            {isUploading ? (
              <div className="rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-blue-600 transition-all"
                  style={{ width: `${Math.max(4, uploadProgress)}%` }}
                />
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {localError ? (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4 text-sm font-medium text-red-700">{localError}</CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_220px_180px] lg:items-end">
          <label className="space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Search</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filename, type, or notes"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            />
          </label>
          <SelectField
            label="Filter"
            value={documentTypeFilter}
            onChange={(event) => setDocumentTypeFilter(event.target.value)}
          >
            <option value="all">All document types</option>
            {projectDocumentTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </SelectField>
          <SelectField
            label="Sort"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value as "newest" | "oldest")}
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </SelectField>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="p-5">
            <LoadingState label="Loading project documents..." />
            <ProjectDocumentSkeleton />
          </CardContent>
        </Card>
      ) : documents.length === 0 ? (
        <EmptyState
          title="No project documents yet"
          description="Upload floor plans, site photos, approvals, contracts, drawings, and project files."
          action="Choose document"
          onAction={() => window.document.getElementById("project-document-file")?.click()}
        />
      ) : filteredDocuments.length === 0 ? (
        <EmptyState
          title="No documents match"
          description="Try clearing the search or document type filter."
          action="Clear filters"
          onAction={() => {
            setSearch("");
            setDocumentTypeFilter("all");
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredDocuments.map((document) => (
            <Card key={document.id} className="border-slate-200 shadow-sm">
              <CardContent className="p-5">
                <div className="flex gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                    {documentIcon(document)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-950">{document.document_name}</p>
                    <p className="mt-1 text-sm text-blue-700">{document.document_type}</p>
                    <div className="mt-3 grid gap-1 text-xs text-slate-500 sm:grid-cols-2">
                      <span>Uploaded by: {document.uploaded_by ?? "Team member"}</span>
                      <span>Size: {formatFileSize(document.file_size)}</span>
                      <span className="sm:col-span-2">Upload Date: {formatDate(document.created_at)}</span>
                    </div>
                    {document.notes ? <p className="mt-3 text-sm text-slate-600">{document.notes}</p> : null}
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPreviewLoading || !canPreviewInline(document)}
                    onClick={() => void openPreview(document)}
                  >
                    Preview
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void onDownload(document)}>
                    Download
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void onDelete(document)}>
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {previewDocument && previewUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl border bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b p-4">
              <div>
                <p className="font-semibold text-slate-950">{previewDocument.document_name}</p>
                <p className="text-sm text-slate-500">{previewDocument.document_type}</p>
              </div>
              <Button variant="outline" onClick={closePreview}>Close</Button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-slate-100 p-4">
              <img src={previewUrl} alt={previewDocument.document_name} className="mx-auto max-h-[70vh] rounded-xl object-contain" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
