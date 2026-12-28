import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useCurrentUser } from "@/modules/auth";
import { analyticsApi, type AnalyticsParams, type AnalyticsService } from "../api/analytics.api";

/** One metric of a service. Keeps the previous figures on screen while the range changes. */
export function useMetric(service: AnalyticsService, params: AnalyticsParams, enabled = true) {
  const user = useCurrentUser();
  return useQuery({
    queryKey: ["admin", "analytics", user?.id, service, params],
    queryFn: ({ signal }) => analyticsApi.query(service, params, signal),
    enabled: enabled && user?.role === "Admin",
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: false,
  });
}

export type MetricQuery = ReturnType<typeof useMetric>;

/** The single figure of a metric queried without `by`; undefined while loading. */
export const metricTotal = (query: MetricQuery) =>
  query.data ? (query.data.rows[0]?.value ?? null) : undefined;
