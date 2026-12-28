import {
  MetricCard,
  PeriodFilter,
  StatTiles,
  type StatTile,
} from "../components/analytics/AnalyticsKit";
import {
  AdminPage,
  BarChart,
  CardGrid,
  DonutChart,
  formatNumber,
  Segmented,
  useListParams,
} from "../components/ui";
import { metricTotal, useMetric, type MetricQuery } from "../hooks/useAnalytics";
import {
  bucketKeys,
  bucketLabel,
  bucketOf,
  formatPercent,
  formatSeconds,
  periodDays,
  periodOf,
  rowLabel,
} from "../utils/analytics";

const GROUPS = {
  mode: { FullTest: "Đề đầy đủ", Practice: "Luyện tập", PartPractice: "Luyện Part" },
  status: { Completed: "Đã nộp", InProgress: "Đang làm", Abandoned: "Bỏ dở" },
};
type Group = keyof typeof GROUPS;

function tile(
  key: string,
  label: string,
  query: MetricQuery,
  previous: MetricQuery,
  format: (value: number | null | undefined) => string = formatNumber,
): StatTile {
  const value = metricTotal(query);
  return {
    key,
    label,
    value: value === undefined && !query.isError ? undefined : format(value),
    current: value,
    previous: metricTotal(previous),
    note: query.isError ? "Chưa tải được" : undefined,
  };
}

/** Attempts per bucket of one group: no row is zero, a hidden one stays empty. */
function groupSeries(
  query: MetricQuery,
  bucket: string,
  keys: string[],
  group: Group,
  name: string,
) {
  const rows = query.data?.rows.filter((row) => row.keys[group] === name);
  const values = new Map(rows?.map((row) => [row.keys[bucket], row.value]));
  const missing = query.isPlaceholderData ? null : 0;
  return keys.map((key) => (values.has(key) ? (values.get(key) ?? null) : missing));
}

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current, previous } = periodOf(days);
  const bucket = bucketOf(days);
  const keys = bucketKeys(bucket, current.from, current.to);
  const group: Group = list.get("group") === "status" ? "status" : "mode";

  const count = useMetric("assessment", { metric: "attempt_count", ...current });
  const countBefore = useMetric("assessment", { metric: "attempt_count", ...previous });
  const learners = useMetric("assessment", { metric: "active_learners", ...current });
  const learnersBefore = useMetric("assessment", { metric: "active_learners", ...previous });
  const completion = useMetric("assessment", { metric: "completion_rate", ...current });
  const completionBefore = useMetric("assessment", { metric: "completion_rate", ...previous });
  const duration = useMetric("assessment", { metric: "avg_duration", ...current });
  const durationBefore = useMetric("assessment", { metric: "avg_duration", ...previous });

  const trend = useMetric("assessment", {
    metric: "attempt_count",
    by: [bucket, group],
    limit: 500,
    ...current,
  });
  const statuses = useMetric("assessment", {
    metric: "attempt_count",
    by: ["status"],
    ...current,
  });
  const tests = useMetric("assessment", {
    metric: "test_popularity",
    by: ["test"],
    limit: 10,
    ...current,
  });

  const series = Object.entries(GROUPS[group]).map(([key, name]) => ({
    key,
    name,
    values: groupSeries(trend, bucket, keys, group, key),
  }));

  return (
    <AdminPage
      eyebrow="Phân tích"
      title="Lượt làm bài"
      actions={<PeriodFilter value={days} onChange={(value) => list.set("days", value)} />}
    >
      <StatTiles
        label="Tổng hợp lượt làm bài"
        items={[
          tile("count", "Lượt làm bài", count, countBefore),
          tile("learners", "Học viên làm bài", learners, learnersBefore),
          tile("completion", "Tỷ lệ hoàn thành", completion, completionBefore, formatPercent),
          tile("duration", "Thời gian trung bình", duration, durationBefore, formatSeconds),
        ]}
      />

      <CardGrid>
        <MetricCard
          title="Theo thời gian"
          span="full"
          queries={[trend]}
          action={
            <Segmented
              label="Nhóm theo"
              value={group}
              options={[
                { value: "mode", label: "Chế độ" },
                { value: "status", label: "Trạng thái" },
              ]}
              onChange={(value) => list.set("group", value)}
            />
          }
        >
          <BarChart
            label="Lượt làm bài theo thời gian"
            stacked
            series={series}
            data={keys.map((key, index) => ({
              label: bucketLabel(key),
              values: Object.fromEntries(series.map((item) => [item.key, item.values[index]])),
            }))}
          />
        </MetricCard>
        <MetricCard title="Trạng thái" queries={[statuses]}>
          <DonutChart
            label="Lượt làm bài theo trạng thái"
            unit="lượt"
            slices={(statuses.data?.rows ?? []).map((row) => ({
              key: row.keys.status ?? "none",
              label: rowLabel(statuses.data, row, "status", GROUPS.status),
              value: row.value ?? 0,
            }))}
          />
        </MetricCard>
        <MetricCard title="Đề được làm nhiều" queries={[tests]}>
          <BarChart
            label="Học viên theo đề"
            layout="horizontal"
            unit="học viên"
            series={[{ key: "learners", name: "Học viên" }]}
            data={(tests.data?.rows ?? [])
              .filter((row) => row.value !== null)
              .map((row) => ({
                label: rowLabel(tests.data, row, "test"),
                values: { learners: row.value },
              }))}
          />
        </MetricCard>
      </CardGrid>
    </AdminPage>
  );
}
