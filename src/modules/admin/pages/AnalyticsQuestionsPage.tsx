import { Link } from "react-router-dom";

import type { AnalyticsRow } from "../api/analytics.api";
import { MetricCard, PeriodFilter } from "../components/analytics/AnalyticsKit";
import { DIFFICULTY_LABELS, PART_NAMES, partNumber } from "../components/exam-bank/bank.constants";
import {
  AdminPage,
  CardGrid,
  DataTable,
  DonutChart,
  formatNumber,
  Segmented,
  useListParams,
  type Column,
} from "../components/ui";
import { useMetric } from "../hooks/useAnalytics";
import { adminError } from "../utils/administration";
import { formatPercent, periodDays, periodOf } from "../utils/analytics";
import styles from "./Administration.module.css";

const PARTS = PART_NAMES.map((_, index) => `Part${index + 1}`);
const partLabel = (part: string | null | undefined) => (part ? `Part ${partNumber(part)}` : "—");

const VIEWS = { hardest: "Khó nhất", missed: "Sai nhiều nhất" };
type View = keyof typeof VIEWS;

type Range = { from: string; to: string };

function Rate({ value, label }: { value: number | null | undefined; label: string }) {
  if (typeof value !== "number") return "—";
  return (
    <div className={styles.metric}>
      <strong>{formatPercent(value)}</strong>
      <progress max={1} value={value} aria-label={label} />
    </div>
  );
}

/** One ranking; keyed by view so the figures of one never show under the header of the other. */
function QuestionRanking({
  view,
  part,
  range,
  onView,
}: {
  view: View;
  part: string | undefined;
  range: Range;
  onView: (view: View) => void;
}) {
  const ranking = useMetric("assessment", {
    metric: view === "missed" ? "most_missed_questions" : "question_p_value",
    by: ["question", "part"],
    limit: 20,
    ...range,
    filters: { part },
  });
  const labels = ranking.data?.labels;

  const columns: Column<AnalyticsRow>[] = [
    {
      key: "question",
      header: "Câu hỏi",
      locked: true,
      render: ({ keys }) => {
        const id = keys.question ?? "";
        const name = labels?.[id] ?? id.slice(0, 8);
        return keys.part ? (
          <Link to={`/admin/exams/part-${partNumber(keys.part)}?question=${id}`}>{name}</Link>
        ) : (
          name
        );
      },
    },
    { key: "part", header: "Part", render: ({ keys }) => partLabel(keys.part) },
    view === "missed"
      ? { key: "missed", header: "Số lần sai", render: (row) => formatNumber(row.value) }
      : {
          key: "accuracy",
          header: "Tỷ lệ đúng",
          render: (row) => <Rate value={row.value} label="Tỷ lệ đúng" />,
        },
    { key: "answers", header: "Lượt trả lời", render: (row) => formatNumber(row.n) },
  ];

  return (
    <DataTable<AnalyticsRow>
      id={`analytics-questions-${view}`}
      label={`Câu hỏi: ${VIEWS[view]}`}
      summary={
        <Segmented
          label="Xếp hạng câu hỏi"
          value={view}
          options={Object.entries(VIEWS).map(([value, label]) => ({ value: value as View, label }))}
          onChange={onView}
        />
      }
      columns={columns}
      // Questions answered by fewer than five learners come without a value.
      rows={ranking.data?.rows.filter((row) => row.value !== null)}
      getRowId={(row) => row.keys.question ?? ""}
      loading={ranking.isPending}
      fetching={ranking.isFetching}
      error={ranking.isError ? adminError(ranking.error) : null}
      onRetry={() => void ranking.refetch()}
      emptyTitle={ranking.data?.suppressed ? "Chưa đủ dữ liệu" : "Chưa có dữ liệu trong khoảng này"}
      emptyDescription={
        ranking.data?.suppressed ? "Cần ít nhất 5 học viên khác nhau cho mỗi câu." : undefined
      }
    />
  );
}

interface LevelRow {
  key: string;
  label: string;
  exposure: number | null;
  accuracy: number | null;
}

const LEVEL_COLUMNS: Column<LevelRow>[] = [
  { key: "level", header: "Độ khó", locked: true, render: (row) => row.label },
  {
    key: "exposure",
    header: "Câu đã được làm",
    render: (row) => <Rate value={row.exposure} label={`Câu đã được làm, ${row.label}`} />,
  },
  {
    key: "accuracy",
    header: "Tỷ lệ đúng",
    render: (row) => <Rate value={row.accuracy} label={`Tỷ lệ đúng, ${row.label}`} />,
  },
];

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current } = periodOf(days);
  const part = PARTS.find((item) => item === list.get("part"));
  const view: View = list.get("view") === "missed" ? "missed" : "hardest";
  const byLevel = { by: ["difficulty"], filters: { part } };

  const exposure = useMetric("assessment", {
    metric: "question_exposure_rate",
    ...byLevel,
    ...current,
  });
  const accuracy = useMetric("assessment", { metric: "accuracy", ...byLevel, ...current });
  // The bank is a snapshot: this metric takes no date range.
  const stock = useMetric("assessment", { metric: "question_count", ...byLevel });

  const level = (query: typeof exposure, key: string) =>
    query.data?.rows.find((row) => row.keys.difficulty === key)?.value ?? null;
  const levels = Object.entries(DIFFICULTY_LABELS);
  const failed = [exposure, accuracy].filter((query) => query.isError);

  return (
    <AdminPage
      eyebrow="Phân tích"
      title="Phân tích câu hỏi"
      actions={<PeriodFilter value={days} onChange={(value) => list.set("days", value)} />}
    >
      <div>
        <Segmented
          label="Part"
          value={part ?? ""}
          options={[
            { value: "", label: "Tất cả" },
            ...PARTS.map((item) => ({ value: item, label: partLabel(item) })),
          ]}
          onChange={(value) => list.set("part", value)}
        />
      </div>

      <QuestionRanking
        key={view}
        view={view}
        part={part}
        range={current}
        onView={(value) => list.set("view", value)}
      />

      <CardGrid layout="wide-left">
        <DataTable<LevelRow>
          id="analytics-difficulty"
          label="Kết quả theo độ khó"
          summary={<strong>Theo độ khó</strong>}
          columns={LEVEL_COLUMNS}
          rows={levels.map(([key, label]) => ({
            key,
            label,
            exposure: level(exposure, key),
            accuracy: level(accuracy, key),
          }))}
          getRowId={(row) => row.key}
          loading={exposure.isPending || accuracy.isPending}
          fetching={exposure.isFetching || accuracy.isFetching}
          error={failed.length ? adminError(failed[0].error) : null}
          onRetry={() => failed.forEach((query) => void query.refetch())}
          emptyTitle="Chưa có dữ liệu"
        />
        <MetricCard title="Độ khó trong kho" queries={[stock]} emptyTitle="Chưa có câu hỏi">
          <DonutChart
            label="Câu hỏi theo độ khó"
            unit="câu"
            slices={levels.map(([key, label]) => ({ key, label, value: level(stock, key) ?? 0 }))}
          />
        </MetricCard>
      </CardGrid>
    </AdminPage>
  );
}
