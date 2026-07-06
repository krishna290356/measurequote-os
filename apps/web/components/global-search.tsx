"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { Input } from "@/components/ui/input";
import { masterDataApi, type Client, type Project, type Room } from "@/lib/master-data-api";
import { quotationApi, type Quotation } from "@/lib/quotation-api";
import { cn } from "@/lib/utils";

type SearchGroup = "Clients" | "Projects" | "Rooms" | "Quotations";

type RoomRecord = {
  room: Room;
  project: Project;
  client: Client | null;
};

type QuotationRecord = {
  quotation: Quotation;
  project: Project;
  client: Client | null;
};

type SearchData = {
  clients: Client[];
  projects: Project[];
  rooms: RoomRecord[];
  quotations: QuotationRecord[];
};

type SearchResult = {
  id: string;
  group: SearchGroup;
  title: string;
  subtitle: string;
  href: string;
  badge: string;
  status?: string | null;
};

type GlobalSearchProps = {
  companyId: string | null;
  className?: string;
  inputClassName?: string;
};

const groupOrder: SearchGroup[] = ["Clients", "Projects", "Rooms", "Quotations"];
const SEARCH_DATA_CACHE_TTL_MS = 5 * 60_000;
const searchDataCache = new Map<string, { data: SearchData; cachedAt: number }>();

function includesQuery(values: Array<string | number | null | undefined>, query: string) {
  return values
    .filter((value) => value !== null && value !== undefined)
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function formatMoney(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) {
    return "₹0";
  }

  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(amount);
}

async function fetchSearchData(companyId: string, signal?: AbortSignal): Promise<SearchData> {
  const [clients, projects] = await Promise.all([
    masterDataApi.clients.list(companyId, { signal }),
    masterDataApi.projects.list(companyId, { signal }),
  ]);
  if (signal?.aborted) {
    throw new DOMException("Search request was cancelled.", "AbortError");
  }

  const clientById = new Map(clients.map((client) => [client.id, client]));

  const [roomResults, quotationResults] = await Promise.all([
    Promise.allSettled(
      projects.map(async (project) => {
        const rooms = await masterDataApi.rooms.list(companyId, project.id, { signal });
        return rooms.map((room) => ({
          client: clientById.get(project.client_id) ?? null,
          project,
          room,
        }));
      }),
    ),
    Promise.allSettled(
      projects.map(async (project) => {
        const quotations = await quotationApi.list(companyId, project.id, { signal });
        return quotations.map((quotation) => ({
          client: clientById.get(project.client_id) ?? null,
          project,
          quotation,
        }));
      }),
    ),
  ]);
  if (signal?.aborted) {
    throw new DOMException("Search request was cancelled.", "AbortError");
  }

  return {
    clients,
    projects,
    rooms: roomResults.flatMap((result) => (result.status === "fulfilled" ? result.value : [])),
    quotations: quotationResults.flatMap((result) => (result.status === "fulfilled" ? result.value : [])),
  };
}

function buildResults(data: SearchData, query: string): Record<SearchGroup, SearchResult[]> {
  const clientById = new Map(data.clients.map((client) => [client.id, client]));
  const normalizedQuery = query.trim().toLowerCase();

  return {
    Clients: data.clients
      .filter((client) =>
        includesQuery([client.name, client.phone, client.email, client.billing_address], normalizedQuery),
      )
      .slice(0, 5)
      .map((client) => ({
        badge: "Client",
        group: "Clients",
        href: `/clients?clientId=${client.id}`,
        id: `client-${client.id}`,
        status: client.archived_at ? "Archived" : "Active",
        subtitle: [client.phone, client.email, client.billing_address].filter(Boolean).join(" · ") || "Client record",
        title: client.name,
      })),
    Projects: data.projects
      .filter((project) => {
        const client = clientById.get(project.client_id);
        return includesQuery(
          [project.name, client?.name, project.project_type, project.site_address, project.status],
          normalizedQuery,
        );
      })
      .slice(0, 5)
      .map((project) => {
        const client = clientById.get(project.client_id);
        return {
          badge: "Project",
          group: "Projects",
          href: `/projects/${project.id}`,
          id: `project-${project.id}`,
          status: project.status,
          subtitle: [client?.name, project.project_type, project.site_address].filter(Boolean).join(" · ") || "Project workspace",
          title: project.name,
        };
      }),
    Rooms: data.rooms
      .filter(({ room }) => includesQuery([room.name, room.level, room.notes], normalizedQuery))
      .slice(0, 5)
      .map(({ client, project, room }) => ({
        badge: "Room",
        group: "Rooms",
        href: `/projects/${project.id}?tab=rooms`,
        id: `room-${room.id}`,
        status: room.level ? `Level ${room.level}` : null,
        subtitle: [project.name, client?.name, room.notes].filter(Boolean).join(" · ") || "Project room",
        title: room.name,
      })),
    Quotations: data.quotations
      .filter(({ client, project, quotation }) =>
        includesQuery(
          [quotation.quotation_number, project.name, client?.name, quotation.status, quotation.total],
          normalizedQuery,
        ),
      )
      .slice(0, 5)
      .map(({ client, project, quotation }) => ({
        badge: "Quotation",
        group: "Quotations",
        href: `/quotations/${quotation.id}`,
        id: `quotation-${quotation.id}`,
        status: quotation.status,
        subtitle: [project.name, client?.name, formatMoney(quotation.total)].filter(Boolean).join(" · "),
        title: quotation.quotation_number,
      })),
  };
}

export function GlobalSearch({ companyId, className, inputClassName }: GlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [data, setData] = useState<SearchData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const latestFetchCompany = useRef<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    setData(null);
    setError(null);
    latestFetchCompany.current = null;
  }, [companyId]);

  useEffect(() => {
    if (!companyId || debouncedQuery.length < 2 || data) {
      return;
    }

    const cached = searchDataCache.get(companyId);
    if (cached && Date.now() - cached.cachedAt < SEARCH_DATA_CACHE_TTL_MS) {
      setData(cached.data);
      return;
    }

    let isCurrent = true;
    const abortController = new AbortController();
    latestFetchCompany.current = companyId;
    setIsLoading(true);
    setError(null);

    fetchSearchData(companyId, abortController.signal)
      .then((nextData) => {
        if (isCurrent && latestFetchCompany.current === companyId) {
          searchDataCache.set(companyId, { data: nextData, cachedAt: Date.now() });
          setData(nextData);
        }
      })
      .catch((caughtError) => {
        if (caughtError instanceof DOMException && caughtError.name === "AbortError") {
          return;
        }
        if (isCurrent) {
          setError(caughtError instanceof Error ? caughtError.message : "Unable to search this workspace.");
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
      abortController.abort();
    };
  }, [companyId, data, debouncedQuery]);

  const groupedResults = useMemo(
    () => (data && debouncedQuery.length >= 2 ? buildResults(data, debouncedQuery) : null),
    [data, debouncedQuery],
  );
  const flatResults = useMemo(
    () => groupOrder.flatMap((group) => groupedResults?.[group] ?? []),
    [groupedResults],
  );
  const shouldShowPanel = isOpen && query.trim().length >= 2;

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery]);

  function navigateToResult(result: SearchResult) {
    setIsOpen(false);
    setQuery("");
    router.push(result.href);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setIsOpen(false);
      return;
    }

    if (!shouldShowPanel || flatResults.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % flatResults.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + flatResults.length) % flatResults.length);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      navigateToResult(flatResults[activeIndex]);
    }
  }

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input
        className={cn("pl-9", inputClassName)}
        placeholder="Search clients, projects, rooms, quotations..."
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => {
          if (query.trim().length >= 2) {
            setIsOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-expanded={shouldShowPanel}
        aria-label="Search workspace"
      />

      {shouldShowPanel ? (
        <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 max-h-[70vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-950/15">
          {!companyId ? (
            <div className="px-4 py-3 text-sm text-slate-500">Select a company to search.</div>
          ) : isLoading ? (
            <div className="px-4 py-3 text-sm text-slate-500">Searching workspace...</div>
          ) : error ? (
            <div className="px-4 py-3 text-sm text-red-600">{error}</div>
          ) : flatResults.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500">No results found</div>
          ) : (
            <div className="space-y-2">
              {groupOrder.map((group) => {
                const results = groupedResults?.[group] ?? [];
                if (results.length === 0) {
                  return null;
                }

                return (
                  <div key={group}>
                    <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      {group}
                    </div>
                    <div className="space-y-1">
                      {results.map((result) => {
                        const resultIndex = flatResults.findIndex((item) => item.id === result.id);
                        const isActive = resultIndex === activeIndex;
                        return (
                          <button
                            key={result.id}
                            type="button"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => navigateToResult(result)}
                            className={cn(
                              "grid w-full grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-2xl px-3 py-2.5 text-left transition",
                              isActive ? "bg-slate-950 text-white" : "hover:bg-slate-50",
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold">{result.title}</span>
                              <span className={cn("block truncate text-xs", isActive ? "text-slate-300" : "text-slate-500")}>
                                {result.subtitle}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {result.status ? (
                                <span
                                  className={cn(
                                    "max-w-24 truncate rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em]",
                                    isActive ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600",
                                  )}
                                >
                                  {result.status}
                                </span>
                              ) : null}
                              <span
                                className={cn(
                                  "rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em]",
                                  isActive ? "bg-white text-slate-950" : "bg-blue-50 text-blue-700",
                                )}
                              >
                                {result.badge}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
