"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/components/auth-provider";
import { ApiError } from "@/lib/api";
import { masterDataApi, type Company } from "@/lib/master-data-api";

type CompanyContextValue = {
  companies: Company[];
  selectedCompany: Company | null;
  selectedCompanyId: string | null;
  isLoading: boolean;
  error: string | null;
  selectCompany: (companyId: string) => void;
  upsertCompany: (company: Company) => void;
  refreshCompanies: () => Promise<void>;
};

const CompanyContext = createContext<CompanyContextValue | null>(null);

const selectedCompanyStorageKey = "measurequote:selected-company-id";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load companies.";
}

function isAuthenticationFailure(error: unknown) {
  if (error instanceof ApiError) {
    return error.status === 401 || error.status === 403;
  }

  const message = getErrorMessage(error).toLowerCase();
  return message.includes("session expired") || message.includes("unauthorized") || message.includes("invalid token");
}

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading, signOut } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCompanies = useCallback(async () => {
    if (!user) {
      setCompanies([]);
      setSelectedCompanyId(null);
      setError(null);
      setIsLoading(false);
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(selectedCompanyStorageKey);
      }
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const nextCompanies = await masterDataApi.companies.list();
      setCompanies(nextCompanies);
      setSelectedCompanyId((currentCompanyId) => {
        const storedCompanyId =
          typeof window !== "undefined"
            ? window.localStorage.getItem(selectedCompanyStorageKey)
            : null;
        const preferredCompanyId = currentCompanyId ?? storedCompanyId;
        const preferredCompany = nextCompanies.find((company) => company.id === preferredCompanyId);
        const nextCompanyId = preferredCompany?.id ?? nextCompanies[0]?.id ?? null;
        if (nextCompanyId && typeof window !== "undefined") {
          window.localStorage.setItem(selectedCompanyStorageKey, nextCompanyId);
        }
        return nextCompanyId;
      });
    } catch (caughtError) {
      if (isAuthenticationFailure(caughtError)) {
        setCompanies([]);
        setSelectedCompanyId(null);
        setError(null);
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(selectedCompanyStorageKey);
        }
        await signOut().catch(() => undefined);
        return;
      }

      setError(getErrorMessage(caughtError));
    } finally {
      setIsLoading(false);
    }
  }, [signOut, user]);

  useEffect(() => {
    if (isAuthLoading) {
      setIsLoading(true);
      return;
    }

    void refreshCompanies();
  }, [isAuthLoading, refreshCompanies]);

  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) ?? null;

  const value = useMemo(
    () => ({
      companies,
      selectedCompany,
      selectedCompanyId,
      isLoading,
      error,
      selectCompany: (companyId: string) => {
        setSelectedCompanyId(companyId);
        window.localStorage.setItem(selectedCompanyStorageKey, companyId);
      },
      upsertCompany: (company: Company) => {
        setCompanies((currentCompanies) => {
          const companyExists = currentCompanies.some((currentCompany) => currentCompany.id === company.id);
          if (companyExists) {
            return currentCompanies.map((currentCompany) =>
              currentCompany.id === company.id ? company : currentCompany,
            );
          }
          return [company, ...currentCompanies];
        });
        setSelectedCompanyId(company.id);
        window.localStorage.setItem(selectedCompanyStorageKey, company.id);
      },
      refreshCompanies,
    }),
    [companies, error, isLoading, selectedCompany, selectedCompanyId],
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  const context = useContext(CompanyContext);
  if (context === null) {
    throw new Error("useCompany must be used within CompanyProvider.");
  }
  return context;
}
