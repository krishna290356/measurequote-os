import { getAccessToken } from "@/lib/supabase-auth";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const COMPANY_ASSETS_BUCKET = "company-assets";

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

export async function uploadCompanyLogo(companyId: string, file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please upload an image file for the company logo.");
  }

  const { anonKey, url } = requireSupabaseConfig();
  const accessToken = await getAccessToken();
  const extension = extensionFromFile(file);
  const objectPath = `${companyId}/logo-${Date.now()}.${extension}`;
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
    throw new Error(message || `Logo upload failed with status ${response.status}`);
  }

  return `${url}/storage/v1/object/public/${COMPANY_ASSETS_BUCKET}/${objectPath}`;
}
