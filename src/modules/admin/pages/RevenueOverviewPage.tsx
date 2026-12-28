import { ChartNoAxesColumn, List, Wallet } from "lucide-react";

import mascot from "@/assets/mascot/oy2-proud.png";
import { MetricCard } from "../components/analytics/AnalyticsKit";
import { OrderDetailDrawer } from "../components/revenue/OrderDetailDrawer";
import { RevenueTrendCard } from "../components/revenue/RevenueTrendCard";
import styles from "../components/revenue/revenue.module.css";
import type { AdminOrder } from "../api/orders.api";
import {
  AdminPage,
  Badge,
  BarChart,
  ButtonLink,
  CardGrid,
  DataTable,
  DonutChart,
  OverviewHero,
  Section,
  useListParams,
  type Column,
} from "../components/ui";
import { metricTotal, useMetric } from "../hooks/useAnalytics";
import { useAdminOrders, useAdminTransactions } from "../hooks/useOrders";
import { adminError } from "../utils/administration";
import { formatVnd, periodDays, periodOf, rowLabel } from "../utils/analytics";
import { ORDER_STATUS, labelOf, listFrom } from "../utils/orders";
import { formatDateTime } from "../utils/userManagement";

const STATUS_NAMES = Object.fromEntries(
  Object.entries(ORDER_STATUS).map(([key, { label }]) => [key, label]),
);

const columns: Column<AdminOrder>[] = [
  {
    key: "code",
    header: "Đơn hàng",
    locked: true,
    render: (row) => (
      <span className={styles.cell}>
        <strong>{row.orderCode}</strong>
        <small>{formatDateTime(row.createdAt)}</small>
      </span>
    ),
  },
  {
    key: "course",
    header: "Khóa học",
    render: (row) => <span className={styles.title}>{row.courseTitle ?? "—"}</span>,
  },
  {
    key: "amount",
    header: "Thành tiền",
    align: "right",
    nowrap: true,
    render: (row) => <strong className={styles.amount}>{formatVnd(row.finalAmount)}</strong>,
  },
  {
    key: "status",
    header: "Trạng thái",
    render: (row) => {
      const status = labelOf(ORDER_STATUS, row.status);
      return (
        <Badge tone={status.tone} dot>
          {status.label}
        </Badge>
      );
    },
  },
];

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current } = periodOf(days);
  const monthRevenue = useMetric("payment", { metric: "revenue", ...periodOf(30).current });
  const byCourse = useMetric("payment", {
    metric: "revenue",
    by: ["course"],
    ...current,
    limit: 6,
  });
  const byStatus = useMetric("payment", { metric: "orders", by: ["status"], ...current });
  const recent = useAdminOrders({ page: 1, pageSize: 6 });
  const month = useAdminOrders({ page: 1, pageSize: 1, from: listFrom("30") });
  const review = useAdminTransactions({ page: 1, pageSize: 1, needsReview: true });
  const total = metricTotal(monthRevenue);
  const failed = "—";
  const attention = recent.data?.summary.needsReview;
  const unmatched = review.data?.summary.needsReview;

  return (
    <AdminPage
      hero={
        <OverviewHero
          eyebrow="Đơn hàng & Doanh thu"
          icon={<Wallet size={15} />}
          title="Tổng quan"
          highlight="doanh thu"
          watermark="REVENUE"
          mascot={mascot}
          actions={
            <>
              <ButtonLink to="/admin/revenue/orders" variant="primary" icon={<List size={15} />}>
                Đơn hàng
              </ButtonLink>
              <ButtonLink to="/admin/revenue/stats" icon={<ChartNoAxesColumn size={15} />}>
                Thống kê
              </ButtonLink>
            </>
          }
          panelLabel="30 ngày qua"
          panelTitle={
            monthRevenue.isError
              ? "Chưa tải được"
              : total === undefined
                ? "Đang tải..."
                : formatVnd(total ?? 0)
          }
          stats={[
            {
              key: "paid",
              label: "Đã thanh toán",
              value: month.isError ? failed : month.data?.summary.paid,
              to: "/admin/revenue/orders?view=paid&days=30",
            },
            {
              key: "pending",
              label: "Chờ thanh toán",
              value: month.isError ? failed : month.data?.summary.pending,
              to: "/admin/revenue/orders?view=pending&days=30",
            },
            {
              key: "review",
              label: "Đơn cần xử lý",
              value: recent.isError ? failed : attention,
              highlight: Boolean(attention),
              to: "/admin/revenue/orders?view=review",
            },
            {
              key: "unmatched",
              label: "Cần đối soát",
              value: review.isError ? failed : unmatched,
              highlight: Boolean(unmatched),
              to: "/admin/revenue/transactions?view=review",
            },
          ]}
        />
      }
    >
      <RevenueTrendCard days={days} onPeriod={(value) => list.set("days", value)} />
      <CardGrid>
        <MetricCard
          title="Khóa học bán chạy"
          queries={[byCourse]}
          action={
            <ButtonLink to={`/admin/revenue/courses?days=${days}`} variant="ghost" size="sm">
              Tất cả
            </ButtonLink>
          }
        >
          <BarChart
            layout="horizontal"
            label="Doanh thu theo khóa học"
            unit="₫"
            series={[{ key: "revenue", name: "Doanh thu" }]}
            data={(byCourse.data?.rows ?? []).map((row) => ({
              label: rowLabel(byCourse.data, row, "course"),
              values: { revenue: row.value },
            }))}
          />
        </MetricCard>
        <MetricCard title="Trạng thái đơn" queries={[byStatus]}>
          <DonutChart
            label="Đơn hàng theo trạng thái"
            unit="đơn"
            slices={(byStatus.data?.rows ?? []).map((row) => ({
              key: row.keys.status ?? "",
              label: rowLabel(byStatus.data, row, "status", STATUS_NAMES),
              value: row.value ?? 0,
            }))}
          />
        </MetricCard>
      </CardGrid>
      <Section
        title="Đơn mới nhất"
        action={
          <ButtonLink to="/admin/revenue/orders" variant="ghost" size="sm">
            Tất cả
          </ButtonLink>
        }
      >
        <DataTable
          id="admin-recent-orders"
          label="Đơn mới nhất"
          columns={columns}
          rows={recent.data?.items}
          getRowId={(row) => row.id}
          onRowClick={(row) => list.set("order", row.id)}
          loading={recent.isPending}
          fetching={recent.isFetching}
          error={recent.isError ? adminError(recent.error) : null}
          onRetry={() => void recent.refetch()}
          emptyTitle="Chưa có đơn hàng"
        />
      </Section>
      <OrderDetailDrawer id={list.get("order") || null} onClose={() => list.set("order", "")} />
    </AdminPage>
  );
}
