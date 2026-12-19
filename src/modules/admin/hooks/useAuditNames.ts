import { useQueries } from "@tanstack/react-query";
import { useCurrentUser } from "@/modules/auth";
import { auditApi } from "../api/audit-logs.api";

// Resolve only IDs on the visible page. Deleted accounts and failed lookups retain their ID.
export function useAuditNames(values: string[]): Map<string, string> {
  return useAuditDirectory(values).names;
}

export function useAuditDirectory(values: string[], inline?: Record<string, string>) {
  const user = useCurrentUser();
  const names = new Map(Object.entries(inline ?? {}));
  if (user?.fullName && !names.has(user.id)) names.set(user.id, user.fullName);
  // A service returning names has already resolved the visible page through Identity.
  const ids = inline ? [] : [...new Set(values)].filter((id) => !names.has(id)).sort();
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += 50) batches.push(ids.slice(i, i + 50));
  const results = useQueries({
    queries: batches.map((batch) => ({
      queryKey: ["admin", "audit-names", user?.id, batch],
      staleTime: 60_000,
      queryFn: ({ signal }: { signal: AbortSignal }) => auditApi.names(batch, signal),
      retry: false,
    })),
  });
  const pending = new Set<string>();
  results.forEach((query, index) => {
    if (query.isPending) batches[index].forEach((id) => pending.add(id));
    query.data?.forEach((account) => names.set(account.id, account.fullName));
  });
  const failed = results.filter((query) => query.isError);
  return {
    names,
    pending,
    failed: failed.length > 0,
    retry: () => failed.forEach((query) => void query.refetch()),
  };
}

export type AuditDirectory = ReturnType<typeof useAuditDirectory>;
