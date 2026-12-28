import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FileWarning, GraduationCap, Landmark, PackageX } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { administrationApi, type TeacherApplication } from "../api/administration.api";
import type { AnalyticsRow } from "../api/analytics.api";
import {
  reconciliationApi,
  type UngrantedOrder,
  type UnmatchedTransaction,
} from "../api/reconciliation.api";
import { StatTiles } from "../components/analytics/AnalyticsKit";
import {
  AdminPage,
  Badge,
  ButtonLink,
  DataTable,
  Segmented,
  formatNumber,
  type Column,
} from "../components/ui";
import { UserCell } from "../components/users/UserBadges";
import { useMetric } from "../hooks/useAnalytics";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import { adminError } from "../utils/administration";
import { formatPercent, formatVnd, rowLabel } from "../utils/analytics";
import { formatDateTime } from "../utils/userManagement";
import styles from "./Administration.module.css";

const KINDS = {
  transactions: {
    label: "Giao dịch chưa khớp",
    icon: <Landmark size={16} />,
    to: "/admin/revenue/transactions?view=review",
  },
  orders: {
    label: "Đơn chưa cấp khóa học",
    icon: <PackageX size={16} />,
    to: "/admin/revenue/orders?view=review",
  },
  tests: {
    label: "Đề thiếu câu",
    icon: <FileWarning size={16} />,
    to: "/admin/exams/list",
  },
  applications: {
    label: "Đơn giáo viên chờ duyệt",
    icon: <GraduationCap size={16} />,
    to: "/admin/teachers/approval",
  },
};
type Kind = keyof typeof KINDS;
const KIND_KEYS = Object.keys(KINDS) as Kind[];

const TRANSACTION_STATUS: Record<string, string> = {
  Matched: "Đã khớp",
  Unmatched: "Không khớp đơn",
  Underpaid: "Chuyển thiếu",
  Overpaid: "Chuyển thừa",
  Invalid: "Không hợp lệ",
  Late: "Chuyển muộn",
  Ambiguous: "Nhiều mã đơn",
};
const FULFILLMENT: Record<string, string> = {
  NotStarted: "Chưa cấp",
  Pending: "Đang cấp",
  Completed: "Đã cấp",
  NeedsReview: "Cần kiểm tra",
};

/** A transfer memo can hold account or phone numbers: long digit runs keep the last four. */
const maskNumbers = (text: string) => text.replace(/\d{4,}(?=\d{4})/g, "••••");

const transactionColumns: Column<UnmatchedTransaction>[] = [
  {
    key: "memo",
    header: "Nội dung chuyển khoản",
    locked: true,
    render: (row) => (
      <span className={styles.excerpt}>
        {row.transferMemo ? maskNumbers(row.transferMemo) : "—"}
      </span>
    ),
  },
  {
    key: "amount",
    header: "Số tiền",
    align: "right",
    nowrap: true,
    render: (row) => <strong>{formatVnd(row.amount)}</strong>,
  },
  {
    key: "status",
    header: "Vấn đề",
    render: (row) => <Badge tone="pearl">{TRANSACTION_STATUS[row.status] ?? row.status}</Badge>,
  },
  { key: "reference", header: "Mã thanh toán", render: (row) => row.paymentReference || "—" },
  { key: "received", header: "Nhận lúc", render: (row) => formatDateTime(row.receivedAt) },
  {
    key: "sepay",
    header: "Mã SePay",
    defaultHidden: true,
    render: (row) => String(row.sePayId),
  },
];
const orderColumns: Column<UngrantedOrder>[] = [
  {
    key: "code",
    header: "Mã đơn",
    locked: true,
    render: (row) => <strong>{row.orderCode}</strong>,
  },
  {
    key: "amount",
    header: "Đã thanh toán",
    align: "right",
    nowrap: true,
    render: (row) => formatVnd(row.finalAmount),
  },
  { key: "paid", header: "Thanh toán lúc", render: (row) => formatDateTime(row.paidAt ?? null) },
  {
    key: "fulfillment",
    header: "Cấp khóa học",
    render: (row) => <Badge tone="pearl">{FULFILLMENT[row.fulfillment] ?? row.fulfillment}</Badge>,
  },
  {
    key: "attempts",
    header: "Số lần thử",
    align: "right",
    render: (row) => formatNumber(row.attemptCount),
  },
];
const applicationColumns: Column<TeacherApplication>[] = [
  {
    key: "name",
    header: "Người đăng ký",
    locked: true,
    render: (row) => <UserCell user={{ ...row, avatarUrl: null, role: "User" }} />,
  },
  {
    key: "statement",
    header: "Kinh nghiệm và nguyện vọng",
    render: (row) => <span className={styles.excerpt}>{row.statement}</span>,
  },
  { key: "date", header: "Thời gian gửi", render: (row) => formatDateTime(row.submittedAt) },
];

export function Component() {
  const navigate = useNavigate();
  const table = useAdminTable();
  const param = table.get("view") as Kind;
  const view = KIND_KEYS.includes(param) ? param : "transactions";
  // Every kind is loaded for its count; only the open one follows the page in the URL.
  const paging = (kind: Kind) => ({
    page: kind === view ? table.filters.page : 1,
    pageSize: table.filters.pageSize,
  });
  const options = {
    enabled: table.enabled,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 15_000,
  } as const;

  const transactions = useQuery({
    ...options,
    queryKey: ["admin", "reconciliation", "transactions", table.viewerId, paging("transactions")],
    queryFn: ({ signal }) => reconciliationApi.transactions(paging("transactions"), signal),
  });
  const orders = useQuery({
    ...options,
    queryKey: ["admin", "reconciliation", "orders", table.viewerId, paging("orders")],
    queryFn: ({ signal }) => reconciliationApi.orders(paging("orders"), signal),
  });
  const applicationFilters = { ...paging("applications"), status: "Pending" };
  const applications = useQuery({
    ...options,
    queryKey: ["admin", "teacher-applications", table.viewerId, applicationFilters],
    queryFn: ({ signal }) => administrationApi.applications(applicationFilters, signal),
  });
  const completeness = useMetric("assessment", {
    metric: "test_completeness",
    by: ["test"],
    limit: 500,
    filters: { status: "Active" },
  });
  const tests = completeness.data?.rows.filter((row) => (row.value ?? 0) < 1);

  const queries = { transactions, orders, tests: completeness, applications };
  const counts: Record<Kind, number | undefined> = {
    transactions: transactions.data?.total,
    orders: orders.data?.total,
    tests: tests?.length,
    applications: applications.data?.totalCount,
  };
  const active = queries[view];
  const pagination = table.pagination(counts[view]);
  useLastPage(pagination, active.isSuccess && !active.isPlaceholderData);

  const testColumns: Column<AnalyticsRow>[] = [
    {
      key: "test",
      header: "Đề",
      locked: true,
      render: (row) => <strong>{rowLabel(completeness.data, row, "test")}</strong>,
    },
    {
      key: "questions",
      header: "Số câu hiện có",
      align: "right",
      render: (row) => formatNumber(row.n),
    },
    {
      key: "ratio",
      header: "Mức đầy đủ",
      align: "right",
      render: (row) => formatPercent(row.value),
    },
  ];
  const shared = {
    label: KINDS[view].label,
    loading: active.isPending,
    fetching: active.isFetching,
    error: active.isError ? adminError(active.error) : null,
    onRetry: () => void active.refetch(),
    pagination,
    emptyTitle: "Không có vấn đề",
  };
  const open = () => navigate(KINDS[view].to);

  return (
    <AdminPage eyebrow="Hệ thống" title="Vấn đề cần xử lý">
      <StatTiles
        label="Số vấn đề theo loại"
        items={KIND_KEYS.map((kind) => ({
          key: kind,
          label: KINDS[kind].label,
          icon: KINDS[kind].icon,
          value: queries[kind].isError
            ? "—"
            : counts[kind] === undefined
              ? undefined
              : formatNumber(counts[kind]),
          note: (
            <ButtonLink size="sm" to={KINDS[kind].to} aria-label={`Mở ${KINDS[kind].label}`}>
              Mở trang
            </ButtonLink>
          ),
        }))}
      />
      <Segmented
        label="Loại vấn đề"
        value={view}
        options={KIND_KEYS.map((kind) => ({ value: kind, label: KINDS[kind].label }))}
        onChange={(kind) => table.set("view", kind)}
      />
      {view === "transactions" && (
        <DataTable
          {...shared}
          id="issues-transactions"
          columns={transactionColumns}
          rows={transactions.data?.items}
          getRowId={(row) => row.id}
          onRowClick={open}
        />
      )}
      {view === "orders" && (
        <DataTable
          {...shared}
          id="issues-orders"
          columns={orderColumns}
          rows={orders.data?.items}
          getRowId={(row) => row.id}
          onRowClick={open}
        />
      )}
      {view === "tests" && (
        <DataTable
          {...shared}
          id="issues-tests"
          columns={testColumns}
          rows={tests?.slice(
            (pagination.page - 1) * pagination.pageSize,
            pagination.page * pagination.pageSize,
          )}
          getRowId={(row) => row.keys.test ?? ""}
          onRowClick={(row) => navigate(`${KINDS.tests.to}?exam=${row.keys.test}`)}
        />
      )}
      {view === "applications" && (
        <DataTable
          {...shared}
          id="issues-applications"
          columns={applicationColumns}
          rows={applications.data?.items}
          getRowId={(row) => row.id}
          onRowClick={open}
        />
      )}
    </AdminPage>
  );
}
