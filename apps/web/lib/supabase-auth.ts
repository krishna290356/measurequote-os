const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const SESSION_STORAGE_KEY = "measurequote:supabase-session";
const EXPIRY_BUFFER_SECONDS = 60;

export type SupabaseUser = {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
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

type AuthActionResult = {
  ok: boolean;
  message?: string;
};

type ResendVerificationParams = {
  type: "signup";
  email: string;
};

export const SIGNUP_RATE_LIMIT_MESSAGE = "Too many signup attempts. Please wait a few minutes and try again.";

export class AuthRateLimitError extends Error {
  constructor(message = SIGNUP_RATE_LIMIT_MESSAGE) {
    super(message);
    this.name = "AuthRateLimitError";
  }
}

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

function authRedirectUrl(path: string) {
  if (!isBrowser()) {
    return undefined;
  }

  return `${window.location.origin}${path}`;
}

function authEndpoint(path: string, redirectPath?: string) {
  const { url } = requireSupabaseConfig();
  const redirectUrl = redirectPath ? authRedirectUrl(redirectPath) : undefined;
  if (!redirectUrl) {
    return `${url}${path}`;
  }

  return `${url}${path}?redirect_to=${encodeURIComponent(redirectUrl)}`;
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

function friendlyAuthError(message: string, fallback: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("email not confirmed") || normalized.includes("not confirmed")) {
    return "Please verify your email before continuing.";
  }
  if (normalized.includes("invalid login credentials")) {
    return "Invalid email or password.";
  }
  if (normalized.includes("invalid email") || normalized.includes("email address is invalid")) {
    return "Enter a valid email address.";
  }
  if (normalized.includes("password should be at least") || normalized.includes("weak password")) {
    return "Password must be at least 8 characters and include a number.";
  }
  if (normalized.includes("rate limit")) {
    return "Please wait a moment before trying again.";
  }
  if (normalized.includes("already registered") || normalized.includes("already exists")) {
    return "An account with this email already exists.";
  }

  return fallback;
}

function isRateLimitAuthMessage(message: string) {
  const normalized = message.toLowerCase();
  return normalized.includes("rate limit") || normalized.includes("too many");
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

export function isEmailVerified(user: SupabaseUser | null | undefined) {
  return Boolean(user?.email_confirmed_at ?? user?.confirmed_at);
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
  const response = await fetch(authEndpoint("/auth/v1/signup", "/auth/callback"), {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email,
      password,
      data: fullName ? { full_name: fullName } : undefined,
      options: {
        email_redirect_to: authRedirectUrl("/auth/callback"),
      },
    }),
  });
  const payload = await parseAuthResponse(response);

  if (!response.ok) {
    const message = getAuthErrorMessage(payload, "Unable to create account.");
    if (isRateLimitAuthMessage(message)) {
      throw new AuthRateLimitError();
    }
    throw new Error(friendlyAuthError(message, message));
  }

  const session = typeof payload === "string" ? null : toSession(payload);
  saveSession(session && isEmailVerified(session.user) ? session : null);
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
    const message = getAuthErrorMessage(payload, "Unable to sign in.");
    throw new Error(friendlyAuthError(message, message));
  }

  const session = toSession(payload);
  if (!session) {
    throw new Error("Unable to start your session. Please try again.");
  }

  if (!isEmailVerified(session.user)) {
    saveSession(null);
    throw new Error("Please verify your email before continuing.");
  }

  saveSession(session);
  return session;
}

export const supabase = {
  auth: {
    async resend({ type, email }: ResendVerificationParams) {
      const response = await fetch(authEndpoint("/auth/v1/resend", "/auth/callback"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          type,
          email,
          options: {
            email_redirect_to: authRedirectUrl("/auth/callback"),
          },
        }),
      });
      const payload = await parseAuthResponse(response);
      if (!response.ok) {
        const message = getAuthErrorMessage(payload, "Unable to resend verification email.");
        return {
          data: null,
          error: new Error(friendlyAuthError(message, message)),
        };
      }
      return { data: payload, error: null };
    },
  },
};

export async function resendVerificationEmail(email: string): Promise<AuthActionResult> {
  const { error } = await supabase.auth.resend({ type: "signup", email });
  if (error) {
    throw error;
  }
  return { ok: true };
}

export async function sendPasswordResetEmail(email: string): Promise<AuthActionResult> {
  const response = await fetch(authEndpoint("/auth/v1/recover", "/reset-password"), {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email,
      gotrue_meta_security: {},
      redirect_to: authRedirectUrl("/reset-password"),
    }),
  });
  const payload = await parseAuthResponse(response);
  if (!response.ok) {
    const message = getAuthErrorMessage(payload, "Unable to send password reset email.");
    if (message.toLowerCase().includes("not found")) {
      return { ok: true };
    }
    throw new Error(friendlyAuthError(message, message));
  }
  return { ok: true };
}

async function fetchCurrentUser(accessToken: string) {
  const { url } = requireSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    method: "GET",
    headers: authHeaders(accessToken),
  });
  const payload = await parseAuthResponse(response);
  const user =
    typeof payload === "string"
      ? null
      : payload.user ?? ("id" in payload ? (payload as unknown as SupabaseUser) : null);
  if (!response.ok || !user) {
    const message = getAuthErrorMessage(payload, "Unable to verify your session.");
    throw new Error(friendlyAuthError(message, message));
  }
  return user;
}

export async function storeSessionFromUrl() {
  if (!isBrowser()) {
    return { session: null, type: null as string | null, error: null as string | null };
  }

  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const searchParams = new URLSearchParams(window.location.search);
  const errorDescription =
    hashParams.get("error_description") ??
    searchParams.get("error_description") ??
    hashParams.get("error") ??
    searchParams.get("error");
  if (errorDescription) {
    return {
      session: null,
      type: hashParams.get("type") ?? searchParams.get("type"),
      error: friendlyAuthError(errorDescription, "Unable to complete authentication."),
    };
  }

  const accessToken = hashParams.get("access_token");
  if (!accessToken) {
    return { session: null, type: searchParams.get("type"), error: null };
  }

  const user = await fetchCurrentUser(accessToken);
  const expiresIn = Number(hashParams.get("expires_in") ?? 3600);
  const session: SupabaseSession = {
    access_token: accessToken,
    refresh_token: hashParams.get("refresh_token") ?? undefined,
    token_type: hashParams.get("token_type") ?? "bearer",
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user,
  };
  saveSession(session);
  window.history.replaceState(null, document.title, window.location.pathname);
  return { session, type: hashParams.get("type"), error: null };
}

export async function updateCurrentUserPassword(password: string) {
  const session = await refreshStoredSession();
  if (!session?.access_token) {
    throw new Error("Please sign in again before changing your password.");
  }

  const { url } = requireSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    method: "PUT",
    headers: authHeaders(session.access_token),
    body: JSON.stringify({ password }),
  });
  const payload = await parseAuthResponse(response);
  if (!response.ok || typeof payload === "string") {
    const message = getAuthErrorMessage(payload, "Unable to update password.");
    throw new Error(friendlyAuthError(message, message));
  }

  const nextSession = toSession(payload);
  if (nextSession) {
    saveSession(nextSession);
  }
  return { ok: true };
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
