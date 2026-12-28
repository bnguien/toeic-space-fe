import type { AnalyticsResult, AnalyticsRow } from "../api/analytics.api";
import { formatNumber } from "../components/ui/numberFormat";

export const PERIODS = ["7", "30", "90", "365"] as const;

/** Valid period of a URL value (`?days=`); 30 days by default. */
export const periodDays = (value: string) =>
  (PERIODS as readonly string[]).includes(value) ? Number(value) : 30;

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The last `days` days up to today and the equally long period before, as UTC dates. */
export function periodOf(days: number, now = Date.now()) {
  return {
    current: { from: iso(now - (days - 1) * DAY), to: iso(now) },
    previous: { from: iso(now - (2 * days - 1) * DAY), to: iso(now - days * DAY) },
  };
}

/** Bucket that keeps a chart readable: days up to 31 days, weeks up to 120, then months. */
export const bucketOf = (days: number): "day" | "week" | "month" =>
  days <= 31 ? "day" : days <= 120 ? "week" : "month";

/** Every bucket key from `from` to `to`, so days without data are drawn as zero. */
export function bucketKeys(bucket: "day" | "week" | "month", from: string, to: string): string[] {
  const end = Date.parse(to);
  if (bucket === "month") {
    const keys: string[] = [];
    const date = new Date(`${from.slice(0, 7)}-01T00:00:00Z`);
    while (date.getTime() <= end) {
      keys.push(date.toISOString().slice(0, 7));
      date.setUTCMonth(date.getUTCMonth() + 1);
    }
    return keys;
  }
  const first = new Date(from);
  const start =
    bucket === "week" ? first.getTime() - ((first.getUTCDay() + 6) % 7) * DAY : first.getTime();
  const step = bucket === "week" ? 7 * DAY : DAY;
  const keys: string[] = [];
  for (let time = start; time <= end; time += step) keys.push(iso(time));
  return keys;
}

/** "2026-12-28" → "28/12"; "2026-12" → "12/2026". */
export function bucketLabel(key: string) {
  const [year, month, day] = key.split("-");
  return day ? `${day}/${month}` : `${month}/${year}`;
}

/** Value of each bucket; missing buckets take `empty` (0 for counts, null for averages). */
export function seriesOf<E extends number | null>(
  result: AnalyticsResult | undefined,
  bucket: "day" | "week" | "month",
  keys: string[],
  empty: E,
): (number | E)[] {
  const values = new Map(result?.rows.map((row) => [row.keys[bucket], row.value]));
  return keys.map((key) => values.get(key) ?? empty);
}

/** Display name of a group: the label from the API, else the given text, else the raw key. */
export function rowLabel(
  result: AnalyticsResult | undefined,
  row: AnalyticsRow,
  dimension: string,
  names: Record<string, string> = {},
) {
  const key = row.keys[dimension];
  if (key === null || key === undefined) return "Không có";
  return names[key] ?? result?.labels[key] ?? key;
}

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });

export const formatPercent = (value: number | null | undefined) =>
  typeof value === "number" ? percent.format(value) : "—";

export const formatVnd = (value: number | null | undefined) =>
  typeof value === "number" ? `${formatNumber(Math.round(value))} ₫` : "—";

/** 95 → "1 phút 35 giây"; 5400 → "1 giờ 30 phút". */
export function formatSeconds(value: number | null | undefined) {
  if (typeof value !== "number") return "—";
  const total = Math.round(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours) return minutes ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
  if (minutes) return seconds ? `${minutes} phút ${seconds} giây` : `${minutes} phút`;
  return `${seconds} giây`;
}
