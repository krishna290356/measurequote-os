const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const SESSION_STORAGE_KEY = "measurequote:supabase-session";
const EXPIRY_BUFFER_SECONDS = 60;

export type SupabaseUser = {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
};

export type SupabaseSession = {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_at: number;
  user: SupabaseUser;
};

type AuthResponsePayload = {
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  expires_at?: number;
  user?: SupabaseUser;
  session?: {
    access_token?: string;
    refresh_token?: string;
    token_type?: string;
    expires_in?: number;
    expires_at?: number;
    user?: SupabaseUser;
  } | null;
  error?: string;
  error_description?: string;
  msg?: string;
  message?: string;
};

function isBrowser() {
  return typeof window !== "undefined";
}

function requireSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return {
    anonKey: SUPABASE_ANON_KEY,
    url: SUPABASE_URL.replace(/\/$/, ""),
  };
}

function authHeaders(accessToken?: string) {
  const { anonKey } = requireSupabaseConfig();
  return {
    apikey: anonKey,
    Authorization: `Bearer ${accessToken ?? anonKey}`,
    "Content-Type": "application/json",
  };
}

function getAuthErrorMessage(payload: AuthResponsePayload | string, fallback: string) {
  if (typeof payload === "string") {
    return payload.trim() || fallback;
  }

  return (
    payload.error_description ??
    payload.msg ??
    payload.message ??
    payload.error ??
    fallback
  );
}

async function parseAuthResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as AuthResponsePayload;
  }

  return (await response.text()) as string;
}

function toSession(payload: AuthResponsePayload): SupabaseSession | null {
  const source = payload.session ?? payload;
  if (!source?.access_token || !source.user) {
    return null;
  }

  const expiresAt =
    source.expires_at ??
    Math.floor(Date.now() / 1000) + (source.expires_in ?? 3600);

  return {
    access_token: source.access_token,
    refresh_token: source.refresh_token,
    token_type: source.token_type,
    expires_at: expiresAt,
    user: source.user,
  };
}

function saveSession(session: SupabaseSession | null) {
  if (!isBrowser()) {
    return;
  }

  if (session) {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

export function getStoredSession() {
  if (!isBrowser()) {
    return null;
  }

  const rawSession = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!rawSession) {
    return null;
  }

  try {
    return JSON.parse(rawSession) as SupabaseSession;
  } catch {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName?: string,
) {
  const { url } = requireSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email,
      password,
      data: fullName ? { full_name: fullName } : undefined,
    }),
  });
  const payload = await parseAuthResponse(response);

  if (!response.ok) {
    throw new Error(getAuthErrorMessage(payload, "Unable to create account."));
  }

  const session = typeof payload === "string" ? null : toSession(payload);
  saveSession(session);
  return { session, user: typeof payload === "string" ? undefined : payload.user };
}

export async function signInWithPassword(email: string, password: string) {
  const { url } = requireSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  });
  const payload = await parseAuthResponse(response);

  if (!response.ok || typeof payload === "string") {
    throw new Error(getAuthErrorMessage(payload, "Unable to sign in."));
  }

  const session = toSession(payload);
  if (!session) {
    throw new Error("Supabase did not return a user session.");
  }

  saveSession(session);
  return session;
}

export async function refreshStoredSession() {
  const storedSession = getStoredSession();
  if (!storedSession?.refresh_token) {
    return storedSession;
  }

  if (storedSession.expires_at - EXPIRY_BUFFER_SECONDS > Math.floor(Date.now() / 1000)) {
    return storedSession;
  }

  const { url } = requireSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ refresh_token: storedSession.refresh_token }),
  });
  const payload = await parseAuthResponse(response);

  if (!response.ok || typeof payload === "string") {
    saveSession(null);
    throw new Error(getAuthErrorMessage(payload, "Session expired. Please sign in again."));
  }

  const session = toSession(payload);
  saveSession(session);
  return session;
}

export async function getAccessToken() {
  const session = await refreshStoredSession();
  return session?.access_token ?? null;
}

export async function signOutCurrentUser() {
  const storedSession = getStoredSession();
  try {
    if (storedSession?.access_token) {
      const { url } = requireSupabaseConfig();
      await fetch(`${url}/auth/v1/logout`, {
        method: "POST",
        headers: authHeaders(storedSession.access_token),
      });
    }
  } finally {
    saveSession(null);
  }
}
