import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Target, Users } from "lucide-react";
import { administrationApi, type PerformanceRow } from "../api/administration.api";
import { usersApi } from "../api/users.api";
import { userKeys } from "../api/users.query-keys";
import {
  AdminPage,
  Button,
  DataTable,
  DataToolbar,
  Segmented,
  type Column,
} from "../components/ui";
import { UserCell } from "../components/users/UserBadges";
import { UserDetailDrawer } from "../components/users/UserDetailDrawer";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import type { ManagedUser } from "../types/user-management.types";
import { adminError } from "../utils/administration";
import { formatDateTime } from "../utils/userManagement";
import styles from "./Administration.module.css";

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });
const rate = (n: number, total: number) => (total ? percent.format(n / total) : "—");
type Row = ManagedUser & { result?: PerformanceRow };

export function Component() {
  const table = useAdminTable();
  const days = ["7", "90"].includes(table.get("days")) ? table.get("days") : "30";
  // Name order avoids computing the most recent session for every account before paging.
  const filters = { ...table.filters, role: "User", sort: "Name", compact: true } as const;
  const users = useQuery({
    queryKey: [...userKeys.list(filters), table.viewerId],
    queryFn: ({ signal }) => usersApi.list(filters, signal),
    enabled: table.enabled,
    retry: false,
  });
  const ids = users.data?.items.map((user) => user.id).sort() ?? [];
  const results = useQuery({
    queryKey: ["admin", "performance", table.viewerId, days, ids],
    queryFn: ({ signal }) => administrationApi.performance(ids, Number(days), signal),
    enabled: table.enabled && users.isSuccess && ids.length > 0,
    retry: false,
  });
  const byId = new Map(results.data?.map((row) => [row.userId, row]));
  const rows = users.data?.items.map((user) => ({ ...user, result: byId.get(user.id) }));
  const pagination = table.pagination(users.data?.totalCount);
  useLastPage(pagination, users.isSuccess);
  const summary = results.data?.reduce(
    (a, b) => ({
      completed: a.completed + b.completed,
      attempts: a.attempts + b.attempts,
      correct: a.correct + b.correct,
      questions: a.questions + b.questions,
    }),
    { completed: 0, attempts: 0, correct: 0, questions: 0 },
  );
  const columns: Column<Row>[] = [
    { key: "student", header: "Học viên", locked: true, render: (row) => <UserCell user={row} /> },
    {
      key: "completed",
      header: "Đã nộp / đã bắt đầu",
      render: ({ result }) =>
        result ? (
          <span className={styles.metric}>
            <strong>
              {result.completed} / {result.attempts}
            </strong>
            <small>{rate(result.completed, result.attempts)}</small>
          </span>
        ) : (
          <small>Chưa làm bài</small>
        ),
    },
    {
      key: "accuracy",
      header: "Tỷ lệ đúng",
      render: ({ result }) =>
        result?.questions ? (
          <div className={styles.metric}>
            <strong>{rate(result.correct, result.questions)}</strong>
            <progress
              max={result.questions}
              value={result.correct}
              aria-label={result.correct + " trên " + result.questions + " câu đúng"}
            />
            <small>
              {result.correct} / {result.questions} câu
            </small>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "score",
      header: "Đề đầy đủ cao nhất",
      render: ({ result }) =>
        result?.bestFullTest != null ? <strong>{result.bestFullTest} / 990</strong> : "—",
    },
    {
      key: "last",
      header: "Bắt đầu gần nhất",
      render: ({ result }) => formatDateTime(result?.lastStartedAt ?? null),
    },
  ];
  const error = users.error ?? results.error;
  const refresh = async () => {
    const updated = await users.refetch();
    // A different set of students already triggers a new batch via the query key.
    if (!updated.isSuccess || !ids.length) return;
    const next = updated.data.items.map((user) => user.id).sort();
    if (ids.length === next.length && ids.every((id, index) => id === next[index])) {
      await results.refetch({ cancelRefetch: false });
    }
  };
  return (
    <AdminPage
      eyebrow="Học viên"
      title="Hiệu quả học tập"
      description="Tính theo ngày bắt đầu bài trong khoảng đã chọn. Tỷ lệ đúng chỉ tính trên các bài đã nộp."
      actions={
        <Button disabled={users.isFetching || results.isFetching} onClick={refresh}>
          Làm mới
        </Button>
      }
    >
      <DataToolbar
        {...table.toolbar}
        placeholder="Tìm tên, email hoặc số điện thoại"
        leading={
          <Segmented
            label="Thời gian"
            value={days}
            options={["7", "30", "90"].map((value) => ({ value, label: value + " ngày" }))}
            onChange={(value) => table.set("days", value)}
          />
        }
      />
      {summary && !error && (
        <section aria-label="Tổng hợp trang này" className={styles.metrics}>
          {(
            [
              [Users, "Có làm bài", byId.size + " / " + ids.length],
              [BookOpenCheck, "Tỷ lệ nộp bài", rate(summary.completed, summary.attempts)],
              [Target, "Tỷ lệ câu đúng", rate(summary.correct, summary.questions)],
            ] as const
          ).map(([Icon, label, value]) => (
            <div key={label}>
              <span className={styles.symbol}>
                <Icon size={22} />
              </span>
              <span>
                <small>{label} · trang này</small>
                <strong>{value}</strong>
              </span>
            </div>
          ))}
        </section>
      )}
      <DataTable<Row>
        id="student-performance"
        label="Kết quả theo học viên"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        onRowClick={(row) => table.set("user", row.id)}
        loading={users.isPending || (ids.length > 0 && results.isPending)}
        fetching={users.isFetching || results.isFetching}
        error={error ? adminError(error) : null}
        onRetry={() => (users.isError ? void users.refetch() : void results.refetch())}
        pagination={pagination}
        emptyTitle="Không tìm thấy học viên"
      />
      <UserDetailDrawer userId={table.get("user") || null} onClose={() => table.set("user", "")} />
    </AdminPage>
  );
}
