import { queryOptions } from "@tanstack/react-query";
import { auditApi, type AuditService } from "../api/audit-logs.api";

// Prefetch and drawer share the request. Assessment can also include the current question.
export function auditDetailOptions(service: AuditService, id: string, viewerId?: string) {
  return queryOptions({
    queryKey: ["admin", "audit-detail", service, viewerId, id],
    queryFn: ({ signal }) => auditApi.detail(service, id, signal),
    staleTime: service === "assessment" ? 15_000 : 5 * 60_000,
    retry: false,
  });
}
