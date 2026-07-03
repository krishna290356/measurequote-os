import { getAccessToken } from "@/lib/supabase-auth";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const SITE_GALLERY_BUCKET = "site-gallery";

export const siteGalleryCategories = [
  "Before Work",
  "During Work",
  "After Completion",
  "Progress Update",
  "Material Delivery",
  "Site Inspection",
  "Portfolio",
  "Other",
] as const;

export type SiteGalleryCategory = (typeof siteGalleryCategories)[number];

export type SiteGalleryImage = {
  id: string;
  company_id: string;
  project_id: string | null;
  client_id: string | null;
  image_name: string;
  category: SiteGalleryCategory;
  folder?: string;
  storage_path: string;
  metadata_path: string;
  file_size: number;
  mime_type: string;
  created_at: string;
  updated_at: string;
  ai_ready: {
    before_after_group_id: string | null;
    progress_stage: string | null;
    portfolio_candidate: boolean;
  };
};

type StorageListItem = {
  name: string;
  id?: string;
  updated_at?: string;
  created_at?: string;
};

const allowedExtensions = new Set(["jpg", "jpeg", "png", "webp"]);
const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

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
    .slice(0, 80) || "site-image";

  return extension ? `${safeBaseName}.${extension}` : safeBaseName;
}

function sanitizeFolderName(folder: string) {
  return (
    folder
      .trim()
      .replace(/[^a-zA-Z0-9._ -]+/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 60) || "Uncategorized"
  );
}

function storageSegment(value: string) {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "uncategorized";
}

function encodeStoragePath(storagePath: string) {
  return storagePath.split("/").map(encodeURIComponent).join("/");
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function storageHeaders(contentType?: string) {
  const { anonKey } = requireSupabaseConfig();
  const accessToken = await getAccessToken();
  return {
    apikey: anonKey,
    Authorization: `Bearer ${accessToken ?? anonKey}`,
    ...(contentType ? { "Content-Type": contentType } : {}),
  };
}

async function storageRequest(storagePath: string, method: "GET" | "DELETE") {
  const { url } = requireSupabaseConfig();
  const response = await fetch(
    `${url}/storage/v1/object/${SITE_GALLERY_BUCKET}/${encodeStoragePath(storagePath)}`,
    {
      method,
      headers: await storageHeaders(),
    },
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Storage request failed with status ${response.status}`);
  }

  return response;
}

export function validateSiteGalleryImage(file: File) {
  const extension = extensionFromFile(file);
  if (!allowedExtensions.has(extension)) {
    throw new Error("Unsupported image type. Upload JPG, JPEG, PNG, or WEBP only.");
  }

  if (file.type && !allowedMimeTypes.has(file.type)) {
    throw new Error("Unsupported image type. Upload JPG, JPEG, PNG, or WEBP only.");
  }
}

export function buildSiteGalleryImagePath(
  companyId: string,
  projectId: string | null | undefined,
  folder: string,
  imageId: string,
  file: File,
) {
  validateSiteGalleryImage(file);
  const folderSegment = storageSegment(sanitizeFolderName(folder));
  const scopeSegment = projectId ? `projects/${projectId}` : "company";
  return `${companyId}/images/${folderSegment}/${scopeSegment}/${imageId}-${sanitizeFilename(file.name)}`;
}

export function buildSiteGalleryMetadataPath(companyId: string, imageId: string) {
  return `${companyId}/metadata/${imageId}.json`;
}

export async function uploadSiteGalleryImage({
  companyId,
  projectId,
  clientId,
  folder = "Uncategorized",
  category,
  file,
  onProgress,
}: {
  companyId: string;
  projectId?: string | null;
  clientId?: string | null;
  folder?: string;
  category: SiteGalleryCategory;
  file: File;
  onProgress?: (progress: number) => void;
}) {
  const { url } = requireSupabaseConfig();
  const imageId = createId();
  const normalizedFolder = sanitizeFolderName(folder);
  const storagePath = buildSiteGalleryImagePath(companyId, projectId, normalizedFolder, imageId, file);
  const metadataPath = buildSiteGalleryMetadataPath(companyId, imageId);
  const uploadUrl = `${url}/storage/v1/object/${SITE_GALLERY_BUCKET}/${encodeStoragePath(storagePath)}`;
  const headers = await storageHeaders(file.type || "application/octet-stream");

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", uploadUrl);
    Object.entries(headers).forEach(([key, value]) => request.setRequestHeader(key, value));
    request.setRequestHeader("x-upsert", "false");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(90);
        resolve();
      } else {
        reject(new Error(request.responseText || `Gallery upload failed with status ${request.status}`));
      }
    };
    request.onerror = () => reject(new Error("Gallery upload failed."));
    request.send(file);
  });

  const now = new Date().toISOString();
  const metadata: SiteGalleryImage = {
    id: imageId,
    company_id: companyId,
    project_id: projectId ?? null,
    client_id: clientId ?? null,
    image_name: file.name,
    category,
    folder: normalizedFolder,
    storage_path: storagePath,
    metadata_path: metadataPath,
    file_size: file.size,
    mime_type: file.type || "image/jpeg",
    created_at: now,
    updated_at: now,
    ai_ready: {
      before_after_group_id: null,
      progress_stage: null,
      portfolio_candidate: category === "Portfolio",
    },
  };

  const metadataResponse = await fetch(
    `${url}/storage/v1/object/${SITE_GALLERY_BUCKET}/${encodeStoragePath(metadataPath)}`,
    {
      method: "POST",
      headers: {
        ...(await storageHeaders("application/json")),
        "x-upsert": "true",
      },
      body: JSON.stringify(metadata),
    },
  );

  if (!metadataResponse.ok) {
    await storageRequest(storagePath, "DELETE").catch(() => undefined);
    const message = await metadataResponse.text();
    throw new Error(message || `Gallery metadata save failed with status ${metadataResponse.status}`);
  }

  onProgress?.(100);
  return metadata;
}

export async function listSiteGalleryImages(companyId: string) {
  const { url } = requireSupabaseConfig();
  const metadataPrefix = `${companyId}/metadata`;
  const response = await fetch(`${url}/storage/v1/object/list/${SITE_GALLERY_BUCKET}`, {
    method: "POST",
    headers: await storageHeaders("application/json"),
    body: JSON.stringify({
      prefix: metadataPrefix,
      limit: 1000,
      offset: 0,
      sortBy: { column: "created_at", order: "desc" },
    }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Gallery list failed with status ${response.status}`);
  }

  const items = (await response.json()) as StorageListItem[];
  const metadataPaths = items
    .map((item) => (item.name.includes("/") ? item.name : `${metadataPrefix}/${item.name}`))
    .filter((path) => path.endsWith(".json"));

  const metadataResults = await Promise.allSettled(
    metadataPaths.map(async (metadataPath) => {
      const metadataResponse = await storageRequest(metadataPath, "GET");
      return (await metadataResponse.json()) as SiteGalleryImage;
    }),
  );

  return metadataResults
    .flatMap((result) => (result.status === "fulfilled" ? [result.value] : []))
    .sort((first, second) => new Date(second.created_at).getTime() - new Date(first.created_at).getTime());
}

export async function fetchSiteGalleryImageBlob(image: SiteGalleryImage) {
  const response = await storageRequest(image.storage_path, "GET");
  return response.blob();
}

export async function downloadSiteGalleryImage(image: SiteGalleryImage) {
  const blob = await fetchSiteGalleryImageBlob(image);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = image.image_name;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function deleteSiteGalleryImage(image: SiteGalleryImage) {
  await storageRequest(image.storage_path, "DELETE");
  await storageRequest(image.metadata_path, "DELETE").catch(() => undefined);
}
