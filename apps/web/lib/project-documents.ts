import { api } from "@/lib/api";
import { getAccessToken } from "@/lib/supabase-auth";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const PROJECT_DOCUMENTS_BUCKET = "project-documents";

export const projectDocumentTypes = [
  "Floor Plan",
  "Site Photo",
  "Quotation",
  "Invoice",
  "Approval",
  "Contract",
  "Electrical Drawing",
  "Plumbing Drawing",
  "3D Design",
  "Material Sample",
  "Other",
] as const;

export type ProjectDocumentType = (typeof projectDocumentTypes)[number];

export type ProjectDocument = {
  id: string;
  company_id: string;
  project_id: string;
  uploaded_by: string | null;
  document_name: string;
  document_type: ProjectDocumentType;
  storage_path: string;
  file_size: number;
  mime_type: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectDocumentPayload = {
  document_name: string;
  document_type: ProjectDocumentType;
  storage_path: string;
  file_size: number;
  mime_type: string;
  notes?: string | null;
};

const allowedExtensions = new Set(["pdf", "png", "jpg", "jpeg", "webp", "docx", "xlsx", "dwg"]);
const allowedMimeTypes = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/acad",
  "application/x-acad",
  "application/autocad_dwg",
  "application/x-autocad",
  "application/dwg",
  "application/x-dwg",
  "image/vnd.dwg",
  "application/octet-stream",
]);

function requireSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "Supabase Storage is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return {
    anonKey: SUPABASE_ANON_KEY,
    url: SUPABASE_URL.replace(/\/$/, ""),
  };
}

function extensionFromFile(file: File) {
  return file.name.split(".").pop()?.toLowerCase() ?? "";
}

function sanitizeFilename(filename: string) {
  const extension = extensionFromFile({ name: filename } as File);
  const baseName = filename.replace(/\.[^.]+$/, "");
  const safeBaseName = baseName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "document";

  return extension ? `${safeBaseName}.${extension}` : safeBaseName;
}

function encodeStoragePath(storagePath: string) {
  return storagePath.split("/").map(encodeURIComponent).join("/");
}

export function validateProjectDocumentFile(file: File) {
  const extension = extensionFromFile(file);
  if (!allowedExtensions.has(extension)) {
    throw new Error("Unsupported file type. Upload PDF, PNG, JPG, JPEG, WEBP, DOCX, XLSX, or DWG exports.");
  }

  if (file.type && !allowedMimeTypes.has(file.type) && extension !== "dwg") {
    throw new Error("Unsupported file type. Upload PDF, PNG, JPG, JPEG, WEBP, DOCX, XLSX, or DWG exports.");
  }
}

export function buildProjectDocumentPath(companyId: string, projectId: string, file: File) {
  validateProjectDocumentFile(file);
  const timestamp = Date.now();
  const safeFilename = sanitizeFilename(file.name);
  return `${companyId}/${projectId}/${timestamp}-${safeFilename}`;
}

export async function uploadProjectDocumentFile({
  companyId,
  projectId,
  file,
  onProgress,
}: {
  companyId: string;
  projectId: string;
  file: File;
  onProgress?: (progress: number) => void;
}) {
  const { anonKey, url } = requireSupabaseConfig();
  const accessToken = await getAccessToken();
  const storagePath = buildProjectDocumentPath(companyId, projectId, file);
  const uploadUrl = `${url}/storage/v1/object/${PROJECT_DOCUMENTS_BUCKET}/${encodeStoragePath(storagePath)}`;

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", uploadUrl);
    request.setRequestHeader("apikey", anonKey);
    request.setRequestHeader("Authorization", `Bearer ${accessToken ?? anonKey}`);
    request.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    request.setRequestHeader("x-upsert", "false");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(request.responseText || `Document upload failed with status ${request.status}`));
      }
    };
    request.onerror = () => reject(new Error("Document upload failed."));
    request.send(file);
  });

  return storagePath;
}

async function storageRequest(storagePath: string, method: "GET" | "DELETE") {
  const { anonKey, url } = requireSupabaseConfig();
  const accessToken = await getAccessToken();
  const response = await fetch(
    `${url}/storage/v1/object/${PROJECT_DOCUMENTS_BUCKET}/${encodeStoragePath(storagePath)}`,
    {
      method,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken ?? anonKey}`,
      },
    },
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Storage request failed with status ${response.status}`);
  }

  return response;
}

export async function deleteProjectDocumentFile(storagePath: string) {
  await storageRequest(storagePath, "DELETE");
}

export async function fetchProjectDocumentBlob(document: ProjectDocument) {
  const response = await storageRequest(document.storage_path, "GET");
  return response.blob();
}

export async function downloadProjectDocumentFile(document: ProjectDocument) {
  const blob = await fetchProjectDocumentBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = document.document_name;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const projectDocumentsApi = {
  list: (companyId: string, projectId: string) =>
    api.get<ProjectDocument[]>(`/api/v1/companies/${companyId}/projects/${projectId}/documents`),
  create: (companyId: string, projectId: string, payload: ProjectDocumentPayload) =>
    api.post<ProjectDocument>(`/api/v1/companies/${companyId}/projects/${projectId}/documents`, payload),
  update: (
    companyId: string,
    projectId: string,
    documentId: string,
    payload: Partial<Pick<ProjectDocumentPayload, "document_name" | "document_type" | "notes">>,
  ) =>
    api.patch<ProjectDocument>(
      `/api/v1/companies/${companyId}/projects/${projectId}/documents/${documentId}`,
      payload,
    ),
  delete: (companyId: string, projectId: string, documentId: string) =>
    api.delete<null>(`/api/v1/companies/${companyId}/projects/${projectId}/documents/${documentId}`),
};
