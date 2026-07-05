import { getAccessToken } from "@/lib/supabase-auth";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const COMPANY_ASSETS_BUCKET = "company-assets";

export function companyAssetPublicUrl(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  if (/^(https?:|blob:|data:)/i.test(value)) {
    return value;
  }

  const { url } = requireSupabaseConfig();
  const storagePath = value.replace(/^\/+/, "");
  return `${url}/storage/v1/object/public/${COMPANY_ASSETS_BUCKET}/${storagePath}`;
}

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
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension && /^[a-z0-9]+$/.test(extension)) {
    return extension;
  }

  return file.type === "image/png" ? "png" : "jpg";
}

async function uploadCompanyImage({
  companyId,
  file,
  assetName,
  errorLabel,
  stableObjectName = false,
}: {
  companyId: string;
  file: File;
  assetName: "logo" | "seal" | "upi-qr";
  errorLabel: string;
  stableObjectName?: boolean;
}) {
  if (!file.type.startsWith("image/")) {
    throw new Error(`Please upload an image file for the company ${errorLabel}.`);
  }

  const { anonKey, url } = requireSupabaseConfig();
  const accessToken = await getAccessToken();
  const extension = extensionFromFile(file);
  const objectPath = stableObjectName
    ? `${companyId}/${assetName}.${extension}`
    : `${companyId}/${assetName}-${Date.now()}.${extension}`;
  const uploadUrl = `${url}/storage/v1/object/${COMPANY_ASSETS_BUCKET}/${objectPath}`;

  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken ?? anonKey}`,
      "Content-Type": file.type || "application/octet-stream",
      "x-upsert": "true",
    },
    body: file,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `${errorLabel} upload failed with status ${response.status}`);
  }

  const publicUrl = `${url}/storage/v1/object/public/${COMPANY_ASSETS_BUCKET}/${objectPath}`;
  return stableObjectName ? `${publicUrl}?v=${Date.now()}` : publicUrl;
}

export function uploadCompanyLogo(companyId: string, file: File) {
  return uploadCompanyImage({ companyId, file, assetName: "logo", errorLabel: "logo" });
}

export function uploadCompanySeal(companyId: string, file: File) {
  return uploadCompanyImage({
    companyId,
    file,
    assetName: "seal",
    errorLabel: "seal",
    stableObjectName: true,
  });
}

export function uploadCompanyUpiQr(companyId: string, file: File) {
  return uploadCompanyImage({
    companyId,
    file,
    assetName: "upi-qr",
    errorLabel: "UPI QR code",
    stableObjectName: true,
  });
}
