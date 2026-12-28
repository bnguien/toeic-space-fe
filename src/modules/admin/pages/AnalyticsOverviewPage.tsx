import { ChartNoAxesCombined } from "lucide-react";

import mascot from "@/assets/mascot/oy2-focus.png";
import { MetricCard, PeriodFilter } from "../components/analytics/AnalyticsKit";
import {
  AdminPage,
  ButtonLink,
  CardGrid,
  DonutChart,
  formatNumber,
  LineChart,
  OverviewHero,
  useListParams,
  type HeroStat,
} from "../components/ui";
import { metricTotal, useMetric, type MetricQuery } from "../hooks/useAnalytics";
import {
  bucketKeys,
  bucketLabel,
  bucketOf,
  formatPercent,
  periodDays,
  periodOf,
  rowLabel,
} from "../utils/analytics";

const MODES = { FullTest: "Đề đầy đủ", Practice: "Luyện tập", PartPractice: "Luyện Part" };

const PAGES = [
  { path: "attempts", label: "Lượt làm bài" },
  { path: "performance", label: "Hiệu quả TOEIC" },
  { path: "parts", label: "Part" },
  { path: "questions", label: "Câu hỏi" },
  { path: "behavior", label: "Hành vi" },
];

/** A figure of the banner: undefined while loading, "—" when hidden or not loaded. */
const figure = (query: MetricQuery, format = formatNumber): HeroStat["value"] => {
  const value = metricTotal(query);
  return value === undefined && !query.isError ? undefined : format(value);
};

/** Counts per bucket: a bucket without a row is zero, a hidden one stays a gap. */
function countSeries(query: MetricQuery, bucket: string, keys: string[]) {
  const values = new Map(query.data?.rows.map((row) => [row.keys[bucket], row.value]));
  const missing = query.isPlaceholderData ? null : 0;
  return keys.map((key) => (values.has(key) ? (values.get(key) ?? null) : missing));
}

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current } = periodOf(days);
  const bucket = bucketOf(days);
  const keys = bucketKeys(bucket, current.from, current.to);

  const attempts = useMetric("assessment", { metric: "attempt_count", ...current });
  const takers = useMetric("assessment", { metric: "active_learners", ...current });
  const learners = useMetric("content", { metric: "active_learners", ...current });
  const completion = useMetric("assessment", { metric: "completion_rate", ...current });
  const students = { role: "User" };
  const registrations = useMetric("identity", {
    metric: "new_registrations",
    ...current,
    filters: students,
  });

  const attemptTrend = useMetric("assessment", {
    metric: "attempt_count",
    by: [bucket],
    limit: 500,
    ...current,
  });
  const takerTrend = useMetric("assessment", {
    metric: "active_learners",
    by: [bucket],
    limit: 500,
    ...current,
  });
  const registrationTrend = useMetric("identity", {
    metric: "new_registrations",
    by: [bucket],
    limit: 500,
    ...current,
    filters: students,
  });
  const newTakerTrend = useMetric("assessment", {
    metric: "new_learners",
    by: [bucket],
    limit: 500,
    ...current,
  });
  const modes = useMetric("assessment", { metric: "attempt_count", by: ["mode"], ...current });

  const points = (left: MetricQuery, right: MetricQuery) => {
    const first = countSeries(left, bucket, keys);
    const second = countSeries(right, bucket, keys);
    return keys.map((key, index) => ({
      label: bucketLabel(key),
      values: { first: first[index], second: second[index] },
    }));
  };
  const attemptTotal = figure(attempts);
  const search = list.get("days") ? `?days=${days}` : "";

  return (
    <AdminPage
      hero={
        <OverviewHero
          eyebrow="Phân tích"
          icon={<ChartNoAxesCombined size={15} />}
          title="Tổng quan"
          highlight="học tập"
          watermark="INSIGHTS"
          mascot={mascot}
          actions={PAGES.map((page) => (
            <ButtonLink key={page.path} to={`/admin/analytics/${page.path}${search}`} size="sm">
              {page.label}
            </ButtonLink>
          ))}
          panelLabel={days === 365 ? "1 năm qua" : `${days} ngày qua`}
          panelTitle={
            attemptTotal === undefined
              ? "Đang tải..."
              : attemptTotal === "—"
                ? "Chưa đủ dữ liệu"
                : `${attemptTotal} lượt làm bài`
          }
          stats={[
            { key: "takers", label: "Người làm bài", value: figure(takers) },
            { key: "completion", label: "Hoàn thành", value: figure(completion, formatPercent) },
            { key: "learners", label: "Người tự học", value: figure(learners) },
            { key: "registrations", label: "Đăng ký mới", value: figure(registrations) },
          ]}
        />
      }
    >
      <div>
        <PeriodFilter value={days} onChange={(value) => list.set("days", value)} />
      </div>

      <CardGrid>
        <MetricCard title="Làm bài" span="full" queries={[attemptTrend, takerTrend]}>
          <LineChart
            label="Lượt làm bài và học viên làm bài"
            series={[
              { key: "first", name: "Lượt làm bài" },
              { key: "second", name: "Học viên" },
            ]}
            data={points(attemptTrend, takerTrend)}
          />
        </MetricCard>
        <MetricCard title="Học viên mới" queries={[registrationTrend, newTakerTrend]}>
          <LineChart
            label="Học viên đăng ký và làm bài lần đầu"
            series={[
              { key: "first", name: "Đăng ký" },
              { key: "second", name: "Làm bài lần đầu" },
            ]}
            data={points(registrationTrend, newTakerTrend)}
          />
        </MetricCard>
        <MetricCard title="Chế độ làm bài" queries={[modes]}>
          <DonutChart
            label="Lượt làm bài theo chế độ"
            unit="lượt"
            slices={(modes.data?.rows ?? []).map((row) => ({
              key: row.keys.mode ?? "none",
              label: rowLabel(modes.data, row, "mode", MODES),
              value: row.value ?? 0,
            }))}
          />
        </MetricCard>
      </CardGrid>
    </AdminPage>
  );
}
