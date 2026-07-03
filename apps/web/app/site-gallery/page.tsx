"use client";

import { Camera, Download, FolderPlus, ImageIcon, Search, Trash2, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { useCompany } from "@/components/company-provider";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { SelectField } from "@/components/form-fields";
import { LoadingState } from "@/components/loading-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import {
  deleteSiteGalleryImage,
  downloadSiteGalleryImage,
  fetchSiteGalleryImageBlob,
  listSiteGalleryImages,
  siteGalleryCategories,
  uploadSiteGalleryImage,
  validateSiteGalleryImage,
  type SiteGalleryCategory,
  type SiteGalleryImage,
} from "@/lib/site-gallery";
import { masterDataApi, type Client, type Project } from "@/lib/master-data-api";

const allFilterValue = "all";
const uncategorizedFolder = "Uncategorized";
const defaultGalleryFolders = [
  "Living Room",
  "Kitchen",
  "Bedroom",
  "Before",
  "After",
  "Progress",
  "Completed Work",
  "Client Site Photos",
  uncategorizedFolder,
];

type UploadResult = {
  fileName: string;
  status: "success" | "error";
  message: string;
};

function normalizeFolderName(folder: string) {
  return folder.trim().replace(/\s+/g, " ").slice(0, 60) || uncategorizedFolder;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function GallerySkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <Card key={index} className="overflow-hidden">
          <LoadingSkeleton className="aspect-[4/3] rounded-none" />
          <CardContent className="space-y-3 p-4">
            <LoadingSkeleton className="h-4 w-2/3" />
            <LoadingSkeleton className="h-3 w-1/2" />
            <LoadingSkeleton className="h-8 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function GalleryCard({
  image,
  imageUrl,
  project,
  client,
  onOpen,
  onDownload,
  onDelete,
}: {
  image: SiteGalleryImage;
  imageUrl?: string;
  project: Project | null;
  client: Client | null;
  onOpen: () => void;
  onDownload: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="group overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-950/10">
      <button type="button" className="block w-full text-left" onClick={onOpen}>
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={image.image_name}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ImageIcon className="h-10 w-10 text-slate-300" />
            </div>
          )}
          <div className="absolute left-3 top-3">
            <Badge className="border-white/40 bg-white/90 text-slate-800 backdrop-blur">
              {image.category}
            </Badge>
          </div>
        </div>
      </button>
      <CardContent className="space-y-4 p-4">
        <div>
          <p className="truncate text-sm font-semibold text-slate-950">{project?.name ?? "Company Gallery"}</p>
          <p className="mt-1 truncate text-sm text-slate-500">{client?.name ?? image.folder ?? uncategorizedFolder}</p>
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>{formatDate(image.created_at)}</span>
          <span>{formatFileSize(image.file_size)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={onDownload}>
            Download
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SiteGalleryPage() {
  const { selectedCompanyId, isLoading: isCompanyLoading, error: companyError } = useCompany();
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [images, setImages] = useState<SiteGalleryImage[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState(allFilterValue);
  const [clientFilter, setClientFilter] = useState(allFilterValue);
  const [categoryFilter, setCategoryFilter] = useState<typeof allFilterValue | SiteGalleryCategory>(allFilterValue);
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedFolder, setSelectedFolder] = useState(uncategorizedFolder);
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<SiteGalleryCategory>("Progress Update");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [selectedImage, setSelectedImage] = useState<SiteGalleryImage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const projectById = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects]);
  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const folderOptions = useMemo(
    () => [
      ...new Set([
        ...defaultGalleryFolders,
        ...customFolders,
        ...images.map((image) => image.folder ?? uncategorizedFolder),
      ]),
    ].sort((first, second) =>
      first === uncategorizedFolder ? -1 : second === uncategorizedFolder ? 1 : first.localeCompare(second),
    ),
    [customFolders, images],
  );

  useEffect(() => {
    if (!selectedCompanyId) {
      setCustomFolders([]);
      return;
    }

    const storedFolders = window.localStorage.getItem(`site-gallery-folders:${selectedCompanyId}`);
    if (!storedFolders) {
      setCustomFolders([]);
      return;
    }

    try {
      const parsed = JSON.parse(storedFolders) as unknown;
      setCustomFolders(
        Array.isArray(parsed)
          ? parsed
              .filter((folder): folder is string => typeof folder === "string")
              .map(normalizeFolderName)
          : [],
      );
    } catch {
      setCustomFolders([]);
    }
  }, [selectedCompanyId]);

  async function loadGallery() {
    if (!selectedCompanyId) {
      setClients([]);
      setProjects([]);
      setImages([]);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [nextClients, nextProjects, nextImages] = await Promise.all([
        masterDataApi.clients.list(selectedCompanyId),
        masterDataApi.projects.list(selectedCompanyId),
        listSiteGalleryImages(selectedCompanyId),
      ]);
      setClients(nextClients);
      setProjects(nextProjects);
      setImages(nextImages);
      setSelectedProjectId((current) =>
        nextProjects.some((project) => project.id === current) ? current : "",
      );
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load Site Gallery.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadGallery();
  }, [selectedCompanyId]);

  useEffect(() => {
    let isDisposed = false;
    const nextUrls: Record<string, string> = {};

    async function loadImageUrls() {
      await Promise.all(
        images.map(async (image) => {
          try {
            const blob = await fetchSiteGalleryImageBlob(image);
            nextUrls[image.id] = URL.createObjectURL(blob);
          } catch {
            nextUrls[image.id] = "";
          }
        }),
      );

      if (!isDisposed) {
        setImageUrls(nextUrls);
      } else {
        Object.values(nextUrls).forEach((url) => {
          if (url) URL.revokeObjectURL(url);
        });
      }
    }

    void loadImageUrls();

    return () => {
      isDisposed = true;
      Object.values(nextUrls).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [images]);

  const filteredImages = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return images
      .filter((image) => {
        const project = image.project_id ? projectById.get(image.project_id) ?? null : null;
        const client = image.client_id ? clientById.get(image.client_id) ?? null : null;
        const searchText = [
          image.image_name,
          image.category,
          image.folder ?? uncategorizedFolder,
          project?.name ?? "",
          client?.name ?? "",
        ].join(" ").toLowerCase();

        return (
          (normalizedSearch.length === 0 || searchText.includes(normalizedSearch)) &&
          (projectFilter === allFilterValue || image.project_id === projectFilter) &&
          (clientFilter === allFilterValue || image.client_id === clientFilter) &&
          (categoryFilter === allFilterValue || image.category === categoryFilter)
        );
      })
      .sort((first, second) =>
        sortOrder === "oldest"
          ? new Date(first.created_at).getTime() - new Date(second.created_at).getTime()
          : new Date(second.created_at).getTime() - new Date(first.created_at).getTime(),
      );
  }, [categoryFilter, clientById, clientFilter, images, projectById, projectFilter, search, sortOrder]);

  function handleFiles(fileList: FileList | null, mode: "replace" | "append" = "replace") {
    const incomingFiles = Array.from(fileList ?? []);
    const validFiles: File[] = [];
    const failedFiles: UploadResult[] = [];

    incomingFiles.forEach((file) => {
      try {
        validateSiteGalleryImage(file);
        validFiles.push(file);
      } catch (caughtError) {
        failedFiles.push({
          fileName: file.name,
          status: "error",
          message: caughtError instanceof Error ? caughtError.message : "Unsupported image type.",
        });
      }
    });

    setSelectedFiles((current) => (mode === "append" ? [...current, ...validFiles] : validFiles));
    setUploadResults(failedFiles);
    setError(
      failedFiles.length > 0
        ? `${failedFiles.length} file${failedFiles.length === 1 ? "" : "s"} could not be selected.`
        : null,
    );
    setSuccessMessage(null);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files, "replace");
  }

  function handleCameraFileChange(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files, "append");
  }

  function removeSelectedFile(indexToRemove: number) {
    setSelectedFiles((current) => current.filter((_, index) => index !== indexToRemove));
    setUploadResults([]);
    setSuccessMessage(null);
  }

  function handleCreateFolder() {
    const rawFolder = window.prompt("Create a Site Gallery folder", "");
    if (!rawFolder?.trim() || !selectedCompanyId) {
      return;
    }

    const folderName = normalizeFolderName(rawFolder);
    const nextFolders = [...new Set([...customFolders, folderName])].sort((first, second) =>
      first === uncategorizedFolder ? -1 : second === uncategorizedFolder ? 1 : first.localeCompare(second),
    );

    setCustomFolders(nextFolders);
    window.localStorage.setItem(`site-gallery-folders:${selectedCompanyId}`, JSON.stringify(nextFolders));
    setSelectedFolder(folderName);
    setSuccessMessage(`Folder "${folderName}" is ready for uploads.`);
    setError(null);
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCompanyId || selectedFiles.length === 0) {
      setError("Select at least one image before uploading.");
      return;
    }

    const project = selectedProjectId ? projectById.get(selectedProjectId) ?? null : null;
    if (selectedProjectId && !project) {
      setError("Select a valid project or leave project blank.");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setError(null);
    setSuccessMessage(null);
    setUploadResults([]);

    const results: UploadResult[] = [];
    const failedFiles: File[] = [];

    try {
      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index];
        try {
          await uploadSiteGalleryImage({
            companyId: selectedCompanyId,
            projectId: project?.id ?? null,
            clientId: project?.client_id ?? null,
            folder: selectedFolder,
            category: selectedCategory,
            file,
            onProgress: (progress) => {
              setUploadProgress(Math.round(((index + progress / 100) / selectedFiles.length) * 100));
            },
          });
          results.push({ fileName: file.name, status: "success", message: "Uploaded" });
        } catch (caughtError) {
          failedFiles.push(file);
          results.push({
            fileName: file.name,
            status: "error",
            message: caughtError instanceof Error ? caughtError.message : "Upload failed.",
          });
        }
      }

      setUploadResults(results);
      if (failedFiles.length === 0) {
        setSelectedFiles([]);
        if (imageInputRef.current) imageInputRef.current.value = "";
        if (cameraInputRef.current) cameraInputRef.current.value = "";
        setSuccessMessage(`Uploaded ${results.length} image${results.length === 1 ? "" : "s"} to Site Gallery.`);
      } else {
        setSelectedFiles(failedFiles);
        setError(
          `Uploaded ${results.length - failedFiles.length} image${
            results.length - failedFiles.length === 1 ? "" : "s"
          }; ${failedFiles.length} failed.`,
        );
      }

      await loadGallery();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to upload gallery image.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDownload(image: SiteGalleryImage) {
    setError(null);
    try {
      await downloadSiteGalleryImage(image);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to download image.");
    }
  }

  async function handleDelete(image: SiteGalleryImage) {
    if (!window.confirm(`Delete ${image.image_name} from Site Gallery?`)) {
      return;
    }

    setError(null);
    setSuccessMessage(null);
    try {
      await deleteSiteGalleryImage(image);
      if (selectedImage?.id === image.id) {
        setSelectedImage(null);
      }
      setSuccessMessage("Image deleted from Site Gallery.");
      await loadGallery();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to delete image.");
    }
  }

  const selectedImageProject = selectedImage?.project_id ? projectById.get(selectedImage.project_id) ?? null : null;
  const selectedImageClient = selectedImage?.client_id ? clientById.get(selectedImage.client_id) ?? null : null;

  return (
    <div className="mq-page">
      <PageHeader
        eyebrow="Site Gallery"
        title="Company Visual Library"
        description="A dedicated image-only gallery for site progress, portfolio, marketing, and before-after visuals."
      />

      {companyError ? <ErrorState message={companyError} /> : null}
      {error ? <ErrorState message={error} onRetry={loadGallery} /> : null}
      {successMessage ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-4 text-sm font-medium text-emerald-800">{successMessage}</CardContent>
        </Card>
      ) : null}

      {!selectedCompanyId && !isCompanyLoading ? (
        <EmptyState
          title="No company selected"
          description="Select or create a company before uploading site images."
          action="Open settings"
          onAction={() => {
            window.location.href = "/settings";
          }}
        />
      ) : null}

      {selectedCompanyId ? (
        <Card className="bg-gradient-to-br from-white to-slate-50">
          <CardHeader>
            <CardTitle>Upload Image</CardTitle>
            <CardDescription>
              Site Gallery accepts JPG, JPEG, PNG, and WEBP only. Project Documents remain the place for PDFs, drawings, and contracts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-5">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                <label className="space-y-1.5">
                  <span className="text-sm font-semibold text-slate-700">Image picker</span>
                  <input
                    ref={imageInputRef}
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm shadow-slate-950/[0.02] file:mr-4 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                  />
                </label>
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full justify-center lg:w-auto"
                    onClick={() => cameraInputRef.current?.click()}
                  >
                    <Camera className="mr-2 h-4 w-4" />
                    Take Photo
                  </Button>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleCameraFileChange}
                    className="hidden"
                  />
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_220px_auto_220px_auto] xl:items-end">
                <SelectField
                  label="Optional Project"
                  value={selectedProjectId}
                  onChange={(event) => setSelectedProjectId(event.target.value)}
                  disabled={isLoading}
                >
                  <option value="">No project / company-level image</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  label="Folder"
                  value={selectedFolder}
                  onChange={(event) => setSelectedFolder(normalizeFolderName(event.target.value))}
                >
                  {folderOptions.map((folder) => (
                    <option key={folder} value={folder}>
                      {folder}
                    </option>
                  ))}
                </SelectField>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full justify-center"
                  onClick={handleCreateFolder}
                >
                  <FolderPlus className="mr-2 h-4 w-4" />
                  Create Folder
                </Button>
                <SelectField
                  label="Category"
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value as SiteGalleryCategory)}
                >
                  {siteGalleryCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </SelectField>
                <Button type="submit" className="h-11 w-full justify-center" disabled={isUploading || selectedFiles.length === 0}>
                  <Upload className="mr-2 h-4 w-4" />
                  {isUploading ? "Uploading..." : "Upload Images"}
                </Button>
              </div>
            </form>
            {selectedFiles.length > 0 ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-800">
                  {selectedFiles.length} image{selectedFiles.length === 1 ? "" : "s"} selected
                </p>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {selectedFiles.map((file, index) => (
                    <div
                      key={`${file.name}-${file.lastModified}-${index}`}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 truncate text-slate-700">
                        {file.name} · {formatFileSize(file.size)}
                      </span>
                      <button
                        type="button"
                        className="shrink-0 text-xs font-semibold text-slate-500 hover:text-red-600"
                        onClick={() => removeSelectedFile(index)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {uploadResults.length > 0 ? (
              <div className="mt-4 grid gap-2">
                {uploadResults.map((result) => (
                  <div
                    key={`${result.fileName}-${result.status}-${result.message}`}
                    className={`rounded-xl border px-3 py-2 text-sm ${
                      result.status === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    <span className="font-semibold">{result.fileName}</span>: {result.message}
                  </div>
                ))}
              </div>
            ) : null}
            {isUploading ? (
              <div className="mt-4 rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-blue-600 transition-all"
                  style={{ width: `${Math.max(4, uploadProgress)}%` }}
                />
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {selectedCompanyId ? (
        <Card>
          <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_220px_220px_220px_160px] lg:items-end">
            <label className="space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Search</span>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="pl-9"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Image, project, client, category"
                />
              </div>
            </label>
            <SelectField label="Project" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}>
              <option value={allFilterValue}>All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </SelectField>
            <SelectField label="Client" value={clientFilter} onChange={(event) => setClientFilter(event.target.value)}>
              <option value={allFilterValue}>All clients</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as typeof allFilterValue | SiteGalleryCategory)}
            >
              <option value={allFilterValue}>All categories</option>
              {siteGalleryCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </SelectField>
            <SelectField label="Sort" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as "newest" | "oldest")}>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </SelectField>
          </CardContent>
        </Card>
      ) : null}

      {isCompanyLoading || isLoading ? <LoadingState label="Loading Site Gallery..." /> : null}
      {isLoading ? <GallerySkeleton /> : null}

      {!isLoading && selectedCompanyId && images.length === 0 ? (
        <EmptyState
          title="No site images yet"
          description="Upload before photos, progress updates, finished project shots, and portfolio images."
          action="Choose image"
          onAction={() => imageInputRef.current?.click()}
        />
      ) : null}

      {!isLoading && selectedCompanyId && images.length > 0 && filteredImages.length === 0 ? (
        <EmptyState
          title="No images match"
          description="Try clearing search or filter selections."
          action="Clear filters"
          onAction={() => {
            setSearch("");
            setProjectFilter(allFilterValue);
            setClientFilter(allFilterValue);
            setCategoryFilter(allFilterValue);
          }}
        />
      ) : null}

      {!isLoading && filteredImages.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filteredImages.map((image) => (
            <GalleryCard
              key={image.id}
              image={image}
              imageUrl={imageUrls[image.id]}
              project={image.project_id ? projectById.get(image.project_id) ?? null : null}
              client={image.client_id ? clientById.get(image.client_id) ?? null : null}
              onOpen={() => setSelectedImage(image)}
              onDownload={() => void handleDownload(image)}
              onDelete={() => void handleDelete(image)}
            />
          ))}
        </div>
      ) : null}

      {selectedImage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-4">
              <div>
                <p className="text-base font-semibold text-slate-950">{selectedImage.image_name}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedImageProject?.name ?? "Company Gallery"} ·{" "}
                  {selectedImageClient?.name ?? selectedImage.folder ?? uncategorizedFolder} ·{" "}
                  {formatDate(selectedImage.created_at)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => void handleDownload(selectedImage)}>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void handleDelete(selectedImage)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setSelectedImage(null)} aria-label="Close preview">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="max-h-[78vh] overflow-auto bg-slate-950 p-4">
              {imageUrls[selectedImage.id] ? (
                <img
                  src={imageUrls[selectedImage.id]}
                  alt={selectedImage.image_name}
                  className="mx-auto max-h-[74vh] rounded-2xl object-contain"
                />
              ) : (
                <div className="flex h-96 items-center justify-center text-slate-400">Preview unavailable</div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
