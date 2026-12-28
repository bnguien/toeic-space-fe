import { useNavigate } from "react-router-dom";

import type { AnalyticsRow } from "../api/analytics.api";
import { StatTiles } from "../components/analytics/AnalyticsKit";
import { PART_NAMES, QUESTION_RANGES, partNumber } from "../components/exam-bank/bank.constants";
import {
  AdminPage,
  Badge,
  Button,
  ButtonLink,
  DataTable,
  Section,
  formatNumber,
  type Column,
} from "../components/ui";
import { metricTotal, useMetric } from "../hooks/useAnalytics";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import type { Question } from "../types/exam-bank.types";
import { adminError } from "../utils/administration";
import { formatPercent, rowLabel } from "../utils/analytics";
import styles from "./Administration.module.css";

// Same values as the Assessment service: ToeicPartRules (questions, 120 minutes),
// DrawPracticeSetHandler (45 + 75 minutes) and ToeicScoreConversion (5-495 per section).
const MINUTES = { Listening: 45, Reading: 75 };
const SCORE = "10–990";

const PARTS = (Object.keys(QUESTION_RANGES) as Question["part"][]).map((part) => {
  const [first, last] = QUESTION_RANGES[part];
  const number = partNumber(part);
  return {
    part,
    number,
    name: PART_NAMES[number - 1],
    section: number <= 4 ? ("Listening" as const) : ("Reading" as const),
    range: `${first}–${last}`,
    questions: last - first + 1,
  };
});
type PartRow = (typeof PARTS)[number];

const questionsOf = (section?: PartRow["section"]) =>
  PARTS.filter((part) => !section || part.section === section).reduce(
    (sum, part) => sum + part.questions,
    0,
  );
const isComplete = (row: AnalyticsRow) => (row.value ?? 0) >= 1;

export function Component() {
  const navigate = useNavigate();
  const table = useAdminTable();
  const stock = useMetric("assessment", { metric: "question_count", by: ["part", "status"] });
  const testCount = useMetric("assessment", { metric: "test_count" });
  // Lowest first, so a list cut at the limit still holds every incomplete test.
  const completeness = useMetric("assessment", {
    metric: "test_completeness",
    by: ["test"],
    limit: 500,
  });

  const tests = completeness.data && [
    ...completeness.data.rows.filter((row) => !isComplete(row)),
    ...completeness.data.rows.filter(isComplete),
  ];
  const incomplete = tests?.filter((row) => !isComplete(row)).length;
  const total = metricTotal(testCount);
  const failed = testCount.isError || completeness.isError;
  const pagination = table.pagination(tests?.length);
  useLastPage(pagination, completeness.isSuccess);

  const stockOf = (part: string, status?: string) => {
    if (!stock.data) return stock.isError ? "—" : "…";
    return formatNumber(
      stock.data.rows
        .filter((row) => row.keys.part === part && (!status || row.keys.status === status))
        .reduce((sum, row) => sum + (row.value ?? 0), 0),
    );
  };

  const partColumns: Column<PartRow>[] = [
    {
      key: "part",
      header: "Part",
      locked: true,
      render: (row) => (
        <span className={styles.metric}>
          <strong>Part {row.number}</strong>
          <small>{row.name}</small>
        </span>
      ),
    },
    {
      key: "section",
      header: "Kỹ năng",
      render: (row) => (
        <Badge tone={row.section === "Listening" ? "blue" : "rose"}>{row.section}</Badge>
      ),
    },
    { key: "range", header: "Câu số", align: "right", nowrap: true, render: (row) => row.range },
    {
      key: "questions",
      header: "Số câu chuẩn",
      align: "right",
      render: (row) => <strong>{row.questions}</strong>,
    },
    { key: "stock", header: "Trong kho", align: "right", render: (row) => stockOf(row.part) },
    {
      key: "active",
      header: "Đang sử dụng",
      align: "right",
      render: (row) => stockOf(row.part, "Active"),
    },
  ];
  const testColumns: Column<AnalyticsRow>[] = [
    {
      key: "test",
      header: "Đề",
      locked: true,
      render: (row) => <strong>{rowLabel(completeness.data, row, "test")}</strong>,
    },
    { key: "questions", header: "Số câu", align: "right", render: (row) => formatNumber(row.n) },
    {
      key: "ratio",
      header: "Mức đầy đủ",
      render: (row) => (
        <span className={styles.metric}>
          <strong>{formatPercent(row.value)}</strong>
          <progress max={1} value={Math.min(1, row.value ?? 0)} aria-label="Mức đầy đủ" />
        </span>
      ),
    },
    {
      key: "state",
      header: "Tình trạng",
      render: (row) =>
        isComplete(row) ? (
          <Badge tone="theme">Đủ câu</Badge>
        ) : (
          <Badge tone="pearl">Thiếu câu</Badge>
        ),
    },
  ];

  return (
    <AdminPage eyebrow="Hệ thống" title="Chuẩn đề TOEIC">
      <StatTiles
        label="Cấu trúc đề chuẩn"
        items={[
          {
            key: "questions",
            label: "Số câu",
            value: formatNumber(questionsOf()),
            note: `Listening ${questionsOf("Listening")} · Reading ${questionsOf("Reading")}`,
          },
          {
            key: "minutes",
            label: "Thời gian",
            value: `${MINUTES.Listening + MINUTES.Reading} phút`,
            note: `Listening ${MINUTES.Listening} · Reading ${MINUTES.Reading}`,
          },
          { key: "score", label: "Thang điểm", value: SCORE, note: "Mỗi kỹ năng 5–495" },
          {
            key: "complete",
            label: "Đề đủ câu",
            value: failed
              ? "—"
              : incomplete === undefined || total === undefined
                ? undefined
                : `${formatNumber((total ?? 0) - incomplete)} / ${formatNumber(total ?? 0)}`,
          },
        ]}
      />
      <Section title="Cấu trúc và kho câu hỏi">
        <DataTable
          id="toeic-standard-parts"
          label="Cấu trúc theo Part"
          columns={partColumns}
          rows={PARTS}
          getRowId={(row) => row.part}
          onRowClick={(row) => navigate(`/admin/exams/part-${row.number}`)}
          fetching={stock.isFetching}
          summary={
            stock.isError ? (
              <Button size="sm" onClick={() => void stock.refetch()}>
                Tải lại số câu trong kho
              </Button>
            ) : undefined
          }
          emptyTitle="Chưa có dữ liệu"
        />
      </Section>
      <Section
        title="Mức đầy đủ của đề"
        action={
          <ButtonLink size="sm" to="/admin/exams/list">
            Danh sách đề
          </ButtonLink>
        }
      >
        <DataTable
          id="toeic-standard-tests"
          label="Mức đầy đủ của đề"
          columns={testColumns}
          rows={tests?.slice(
            (pagination.page - 1) * pagination.pageSize,
            pagination.page * pagination.pageSize,
          )}
          getRowId={(row) => row.keys.test ?? ""}
          onRowClick={(row) => navigate(`/admin/exams/list?exam=${row.keys.test}`)}
          loading={completeness.isPending}
          fetching={completeness.isFetching}
          error={completeness.isError ? adminError(completeness.error) : null}
          onRetry={() => void completeness.refetch()}
          pagination={pagination}
          emptyTitle="Chưa có đề thi"
        />
      </Section>
    </AdminPage>
  );
}
