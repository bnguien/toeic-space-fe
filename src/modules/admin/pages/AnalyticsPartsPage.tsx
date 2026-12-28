import {
  MetricCard,
  PeriodFilter,
  StatTiles,
  type StatTile,
} from "../components/analytics/AnalyticsKit";
import { DIFFICULTY_LABELS, PART_NAMES } from "../components/exam-bank/bank.constants";
import {
  AdminPage,
  BarChart,
  CardGrid,
  DataTable,
  formatNumber,
  Segmented,
  useListParams,
  type Column,
} from "../components/ui";
import { metricTotal, useMetric, type MetricQuery } from "../hooks/useAnalytics";
import { adminError } from "../utils/administration";
import { formatPercent, formatSeconds, periodDays, periodOf } from "../utils/analytics";
import styles from "./Administration.module.css";

const PARTS = PART_NAMES.map((name, index) => ({
  key: `Part${index + 1}`,
  label: `Part ${index + 1}`,
  name,
}));

interface PartRow {
  key: string;
  label: string;
  name: string;
  accuracy: number | null;
  skip: number | null;
  answers: number | null;
}

const COLUMNS: Column<PartRow>[] = [
  {
    key: "part",
    header: "Part",
    locked: true,
    render: (row) => (
      <span className={styles.metric}>
        <strong>{row.label}</strong>
        <small>{row.name}</small>
      </span>
    ),
  },
  {
    key: "accuracy",
    header: "Tỷ lệ đúng",
    render: (row) =>
      row.accuracy === null ? (
        "—"
      ) : (
        <div className={styles.metric}>
          <strong>{formatPercent(row.accuracy)}</strong>
          <progress max={1} value={row.accuracy} aria-label={`Tỷ lệ đúng ${row.label}`} />
        </div>
      ),
  },
  { key: "skip", header: "Bỏ trống", render: (row) => formatPercent(row.skip) },
  { key: "answers", header: "Câu đã chấm", render: (row) => formatNumber(row.answers) },
];

/** The previous figure is a note: more skipping or more time is not "up" in a good sense. */
function tile(
  key: string,
  label: string,
  query: MetricQuery,
  previous: MetricQuery,
  format: (value: number | null | undefined) => string,
): StatTile {
  const value = metricTotal(query);
  const before = metricTotal(previous);
  return {
    key,
    label,
    value: value === undefined && !query.isError ? undefined : format(value),
    note: query.isError
      ? "Chưa tải được"
      : typeof before === "number"
        ? `Kỳ trước ${format(before)}`
        : undefined,
  };
}

const byPart = (query: MetricQuery) => new Map(query.data?.rows.map((row) => [row.keys.part, row]));

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current, previous } = periodOf(days);
  const part = PARTS.find((item) => item.key === list.get("part"))?.key;
  const now = { ...current, filters: { part } };
  const before = { ...previous, filters: { part } };

  const accuracy = useMetric("assessment", { metric: "accuracy", ...now });
  const accuracyBefore = useMetric("assessment", { metric: "accuracy", ...before });
  const skip = useMetric("assessment", { metric: "skip_rate", ...now });
  const skipBefore = useMetric("assessment", { metric: "skip_rate", ...before });
  const time = useMetric("assessment", { metric: "avg_time_per_question", ...now });
  const timeBefore = useMetric("assessment", { metric: "avg_time_per_question", ...before });

  const partAccuracy = useMetric("assessment", { metric: "accuracy", by: ["part"], ...current });
  const partSkip = useMetric("assessment", { metric: "skip_rate", by: ["part"], ...current });
  const partTime = useMetric("assessment", {
    metric: "avg_time_per_question",
    by: ["part"],
    ...current,
  });
  // The bank is a snapshot: this metric takes no date range.
  const stock = useMetric("assessment", {
    metric: "question_count",
    by: ["part", "difficulty"],
  });

  const accuracies = byPart(partAccuracy);
  const skips = byPart(partSkip);
  const times = byPart(partTime);
  const rows = PARTS.map<PartRow>((item) => {
    const row = accuracies.get(item.key);
    const value = row?.value ?? null;
    return {
      ...item,
      accuracy: value,
      skip: skips.get(item.key)?.value ?? null,
      // Hidden groups come with n = 0, which is not their real count.
      answers: value === null ? null : (row?.n ?? null),
    };
  });
  const failed = [partAccuracy, partSkip].filter((query) => query.isError);

  return (
    <AdminPage
      eyebrow="Phân tích"
      title="Phân tích Part"
      actions={<PeriodFilter value={days} onChange={(value) => list.set("days", value)} />}
    >
      <div>
        <Segmented
          label="Part"
          value={part ?? ""}
          options={[
            { value: "", label: "Tất cả" },
            ...PARTS.map((item) => ({ value: item.key, label: item.label })),
          ]}
          onChange={(value) => list.set("part", value)}
        />
      </div>
      <StatTiles
        label="Kết quả trả lời"
        items={[
          tile("accuracy", "Tỷ lệ đúng", accuracy, accuracyBefore, formatPercent),
          tile("skip", "Tỷ lệ bỏ trống", skip, skipBefore, formatPercent),
          tile("time", "Thời gian mỗi câu", time, timeBefore, formatSeconds),
        ]}
      />

      <DataTable<PartRow>
        id="analytics-parts"
        label="Kết quả theo Part"
        summary={<strong>So sánh các Part</strong>}
        columns={COLUMNS}
        rows={rows}
        getRowId={(row) => row.key}
        activeRowId={part}
        loading={partAccuracy.isPending || partSkip.isPending}
        fetching={partAccuracy.isFetching || partSkip.isFetching}
        error={failed.length ? adminError(failed[0].error) : null}
        onRetry={() => failed.forEach((query) => void query.refetch())}
        emptyTitle="Chưa có dữ liệu"
      />

      <CardGrid>
        <MetricCard title="Thời gian mỗi câu" queries={[partTime]}>
          <BarChart
            label="Thời gian trung bình mỗi câu theo Part"
            unit="giây"
            series={[{ key: "seconds", name: "Trung bình" }]}
            data={PARTS.map((item) => ({
              label: item.label,
              values: { seconds: times.get(item.key)?.value ?? null },
            }))}
          />
        </MetricCard>
        <MetricCard title="Kho câu hỏi" queries={[stock]} emptyTitle="Chưa có câu hỏi">
          <BarChart
            label="Số câu hỏi theo Part và độ khó"
            unit="câu"
            stacked
            series={Object.entries(DIFFICULTY_LABELS).map(([key, name]) => ({ key, name }))}
            data={PARTS.map((item) => ({
              label: item.label,
              values: Object.fromEntries(
                Object.keys(DIFFICULTY_LABELS).map((level) => [
                  level,
                  stock.data?.rows.find(
                    (row) => row.keys.part === item.key && row.keys.difficulty === level,
                  )?.value ?? 0,
                ]),
              ),
            }))}
          />
        </MetricCard>
      </CardGrid>
    </AdminPage>
  );
}
