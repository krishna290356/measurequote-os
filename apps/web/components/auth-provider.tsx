"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { setApiAccessTokenProvider } from "@/lib/api";
import {
  getAccessToken,
  isEmailVerified,
  refreshStoredSession,
  signInWithPassword,
  signOutCurrentUser,
  signUpWithEmail,
  type SupabaseSession,
  type SupabaseUser,
} from "@/lib/supabase-auth";

type AuthContextValue = {
  session: SupabaseSession | null;
  user: SupabaseUser | null;
  isLoading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ needsEmailVerification: boolean; email: string }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<SupabaseSession | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readableError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SupabaseSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refreshSession() {
    const nextSession = await refreshStoredSession();
    setSession(nextSession);
    return nextSession;
  }

  useEffect(() => {
    setApiAccessTokenProvider(getAccessToken);

    async function loadSession() {
      setIsLoading(true);
      setError(null);
      try {
        await refreshSession();
      } catch (caughtError) {
        setError(readableError(caughtError, "Unable to load user session."));
        setSession(null);
      } finally {
        setIsLoading(false);
      }
    }

    void loadSession();

    return () => {
      setApiAccessTokenProvider(null);
    };
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      error,
      signIn: async (email: string, password: string) => {
        setError(null);
        const nextSession = await signInWithPassword(email, password);
        setSession(nextSession);
      },
      signUp: async (email: string, password: string, fullName?: string) => {
        setError(null);
        const result = await signUpWithEmail(email, password, fullName);
        if (!result.session) {
          return { needsEmailVerification: true, email };
        }
        if (!isEmailVerified(result.session.user)) {
          return { needsEmailVerification: true, email };
        }
        setSession(result.session);
        return { needsEmailVerification: false, email };
      },
      signOut: async () => {
        setError(null);
        await signOutCurrentUser();
        setSession(null);
      },
      refreshSession,
    }),
    [error, isLoading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
