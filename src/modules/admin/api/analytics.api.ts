import { z } from "zod";

import { httpClient } from "@/services/http";
import { parseResponse } from "./schemas";

/** Services that answer the shared, read-only analytics contract (docs/analytics-catalog.md). */
export type AnalyticsService = "payment" | "assessment" | "content" | "identity" | "classroom";

export interface AnalyticsParams {
  metric: string;
  /** Up to two dimensions, e.g. ["day", "course"]. */
  by?: string[];
  /** yyyy-MM-dd, both ends included (UTC days). */
  from?: string;
  to?: string;
  limit?: number;
  /** Extra filters of the metric: course_id, part, mode, status... */
  filters?: Record<string, string | number | undefined>;
}

const rowSchema = z
  .object({ value: z.number().nullish(), n: z.number().nullish() })
  .catchall(z.union([z.string(), z.number(), z.boolean(), z.null()]))
  .transform(({ value, n, ...keys }) => ({
    value: value ?? null,
    n: n ?? 0,
    /** Dimension values of the group; null = the group without a value. */
    keys: Object.fromEntries(
      Object.entries(keys).map(([key, item]) => [key, item === null ? null : String(item)]),
    ) as Record<string, string | null>,
  }));

const resultSchema = z.object({
  metric: z.string(),
  unit: z.string(),
  countUnit: z.string(),
  rows: z.array(rowSchema),
  /** Groups hidden because fewer than five different learners are behind them. */
  suppressed: z
    .number()
    .nullish()
    .transform((value) => value ?? 0),
  truncated: z
    .boolean()
    .nullish()
    .transform((value) => value ?? false),
  labels: z
    .record(z.string(), z.string())
    .nullish()
    .transform((value) => value ?? {}),
});

export type AnalyticsResult = z.output<typeof resultSchema>;
export type AnalyticsRow = AnalyticsResult["rows"][number];

export const analyticsApi = {
  query: async (
    service: AnalyticsService,
    { metric, by, from, to, limit, filters }: AnalyticsParams,
    signal?: AbortSignal,
  ) => {
    const url = `/${service}/api/v1/analytics/query`;
    const params = { metric, by: by?.join(",") || undefined, from, to, limit, ...filters };
    return parseResponse(resultSchema, (await httpClient.get(url, { params, signal })).data, url);
  },
};
