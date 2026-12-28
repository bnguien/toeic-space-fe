import type { AnalyticsResult } from "../api/analytics.api";
import { MetricCard } from "../components/analytics/AnalyticsKit";
import { STATUS_LABELS } from "../components/exam-bank/bank.constants";
import {
  AdminPage,
  Breakdown,
  ButtonLink,
  CardGrid,
  type BreakdownRow,
  type Segment,
} from "../components/ui";
import { useMetric } from "../hooks/useAnalytics";
import { courseLevelLabels, courseStatusLabels } from "../utils/courseHelpers";

const COLORS = ["var(--theme)", "var(--theme-light)", "var(--ui-pearl-line)"];
const SHADES = ["var(--theme-light)", "var(--theme-mid)", "var(--theme-strong)"];
const EMPTY = "Chưa có nội dung";

/** In use first, then drafts, then archived. */
const BANK_STATUSES = ["Active", "Draft", "Archived"].map((key) => ({
  key,
  label: STATUS_LABELS[key],
}));
const COURSE_STATUSES = (["Published", "Draft", "Archived"] as const).map((key) => ({
  key,
  label: courseStatusLabels[key],
}));
const COURSE_LEVELS = (["Beginner", "Intermediate", "Advanced"] as const).map((key) => ({
  key,
  label: courseLevelLabels[key],
}));
const SECTIONS = [
  { key: "Listening", label: "Listening" },
  { key: "Reading", label: "Reading" },
];
const SET_KINDS = [
  { key: "Level", label: "Theo mức điểm" },
  { key: "Topic", label: "Theo chủ đề" },
  { key: "PartDrill", label: "Theo Part" },
];

type Group = { key: string; label: string };

/** Share of each group of a dimension, optionally within one group of another dimension. */
const segments = (
  result: AnalyticsResult | undefined,
  dimension: string,
  groups: Group[],
  colors: string[],
  within?: [dimension: string, key: string],
): Segment[] =>
  groups.map((group, index) => ({
    ...group,
    color: colors[index],
    value: (result?.rows ?? [])
      .filter(
        (row) =>
          row.keys[dimension] === group.key && (!within || row.keys[within[0]] === within[1]),
      )
      .reduce((sum, row) => sum + (row.value ?? 0), 0),
  }));

const link = (to: string) => (
  <ButtonLink size="sm" to={to}>
    Xem danh sách
  </ButtonLink>
);

export function Component() {
  const tests = useMetric("assessment", { metric: "test_count", by: ["status"] });
  const sets = useMetric("assessment", { metric: "practice_set_count", by: ["kind", "status"] });
  const questions = useMetric("assessment", {
    metric: "question_count",
    by: ["section", "status"],
  });
  const courses = useMetric("content", { metric: "course_count", by: ["status", "level"] });

  /** One status share line per group of `dimension`. */
  const byStatus = (
    result: AnalyticsResult | undefined,
    dimension: string,
    groups: Group[],
  ): BreakdownRow[] =>
    groups.map(({ key, label }) => ({
      key,
      title: label,
      segments: segments(result, "status", BANK_STATUSES, COLORS, [dimension, key]),
    }));

  return (
    <AdminPage eyebrow="Hệ thống" title="Kho nội dung">
      <CardGrid>
        <MetricCard
          title="Đề thi"
          queries={[tests]}
          emptyTitle={EMPTY}
          action={link("/admin/exams/list")}
        >
          <Breakdown
            rows={[
              {
                key: "status",
                title: "Trạng thái",
                segments: segments(tests.data, "status", BANK_STATUSES, COLORS),
              },
            ]}
          />
        </MetricCard>
        <MetricCard
          title="Khóa học"
          queries={[courses]}
          emptyTitle={EMPTY}
          action={link("/admin/courses/list")}
        >
          <Breakdown
            rows={[
              {
                key: "status",
                title: "Trạng thái",
                segments: segments(courses.data, "status", COURSE_STATUSES, COLORS),
              },
              {
                key: "level",
                title: "Trình độ",
                segments: segments(courses.data, "level", COURSE_LEVELS, SHADES),
              },
            ]}
          />
        </MetricCard>
        <MetricCard
          title="Câu hỏi"
          queries={[questions]}
          emptyTitle={EMPTY}
          action={
            <ButtonLink size="sm" to="/admin/exams">
              Xem ngân hàng đề
            </ButtonLink>
          }
        >
          <Breakdown rows={byStatus(questions.data, "section", SECTIONS)} />
        </MetricCard>
        <MetricCard title="Bộ luyện tập" queries={[sets]} emptyTitle={EMPTY}>
          <Breakdown rows={byStatus(sets.data, "kind", SET_KINDS)} />
        </MetricCard>
      </CardGrid>
    </AdminPage>
  );
}
