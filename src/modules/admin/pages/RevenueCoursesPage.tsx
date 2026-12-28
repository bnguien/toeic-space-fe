import { useNavigate } from "react-router-dom";
import { Download } from "lucide-react";

import { MetricCard, PeriodFilter } from "../components/analytics/AnalyticsKit";
import styles from "../components/revenue/revenue.module.css";
import {
  AdminPage,
  BarChart,
  Button,
  DataTable,
  downloadCsv,
  formatNumber,
  useListParams,
  type Column,
} from "../components/ui";
import { useMetric } from "../hooks/useAnalytics";
import { adminError } from "../utils/administration";
import { formatPercent, formatVnd, periodDays, periodOf } from "../utils/analytics";

interface CourseSales {
  id: string;
  title: string;
  revenue: number;
  paid: number;
  discount: number;
  placed: number;
}

const TOP = 8;

/** Sales of each course; courses with orders but no payment yet are listed too. */
export function Component() {
  const list = useListParams();
  const navigate = useNavigate();
  const days = periodDays(list.get("days"));
  const params = { by: ["course"], ...periodOf(days).current, limit: 500 };
  const revenue = useMetric("payment", { metric: "revenue", ...params });
  const discount = useMetric("payment", { metric: "discount_amount", ...params });
  const placed = useMetric("payment", { metric: "orders", ...params });
  const queries = [revenue, discount, placed];
  const failed = queries.find((query) => query.isError);
  const loading = queries.some((query) => query.isPending);

  const courses = new Map<string, CourseSales>();
  const at = (id: string, title: string | undefined) => {
    const known = courses.get(id);
    if (known) return known;
    const created = { id, title: title ?? id, revenue: 0, paid: 0, discount: 0, placed: 0 };
    courses.set(id, created);
    return created;
  };
  revenue.data?.rows.forEach((row) => {
    if (!row.keys.course) return;
    const course = at(row.keys.course, revenue.data.labels[row.keys.course]);
    course.revenue = row.value ?? 0;
    course.paid = row.n;
  });
  discount.data?.rows.forEach((row) => {
    if (row.keys.course)
      at(row.keys.course, discount.data.labels[row.keys.course]).discount = row.value ?? 0;
  });
  placed.data?.rows.forEach((row) => {
    if (row.keys.course)
      at(row.keys.course, placed.data.labels[row.keys.course]).placed = row.value ?? 0;
  });
  const rows = [...courses.values()].sort((a, b) => b.revenue - a.revenue || b.placed - a.placed);
  const total = rows.reduce((sum, row) => sum + row.revenue, 0);

  const columns: Column<CourseSales>[] = [
    {
      key: "title",
      header: "Khóa học",
      locked: true,
      render: (row) => <strong className={styles.title}>{row.title}</strong>,
    },
    {
      key: "revenue",
      header: "Doanh thu",
      align: "right",
      nowrap: true,
      render: (row) => <strong className={styles.amount}>{formatVnd(row.revenue)}</strong>,
    },
    {
      key: "share",
      header: "Tỷ trọng",
      align: "right",
      render: (row) => (total ? formatPercent(row.revenue / total) : "—"),
    },
    {
      key: "paid",
      header: "Đơn đã trả",
      align: "right",
      render: (row) => formatNumber(row.paid),
    },
    {
      key: "placed",
      header: "Đơn đã tạo",
      align: "right",
      render: (row) => formatNumber(row.placed),
    },
    {
      key: "average",
      header: "Trung bình / đơn",
      align: "right",
      nowrap: true,
      render: (row) => (row.paid ? formatVnd(row.revenue / row.paid) : "—"),
    },
    {
      key: "discount",
      header: "Đã giảm",
      align: "right",
      nowrap: true,
      defaultHidden: true,
      render: (row) => formatVnd(row.discount),
    },
  ];

  return (
    <AdminPage
      eyebrow="Đơn hàng & Doanh thu"
      title="Doanh thu theo khóa học"
      actions={
        <>
          <PeriodFilter value={days} onChange={(value) => list.set("days", value)} />
          <Button
            icon={<Download size={16} />}
            disabled={loading || Boolean(failed) || !rows.length}
            onClick={() =>
              downloadCsv(
                `doanh-thu-khoa-hoc-${days}-ngay`,
                [
                  { header: "Khóa học", value: (row) => row.title },
                  { header: "Doanh thu", value: (row) => row.revenue },
                  { header: "Đơn đã trả", value: (row) => row.paid },
                  { header: "Đơn đã tạo", value: (row) => row.placed },
                  { header: "Đã giảm", value: (row) => row.discount },
                ],
                rows,
              )
            }
          >
            Xuất CSV
          </Button>
        </>
      }
    >
      {total > 0 && !failed && (
        <MetricCard title={`${Math.min(TOP, rows.length)} khóa học dẫn đầu`} queries={[revenue]}>
          <BarChart
            layout="horizontal"
            label="Khóa học có doanh thu cao nhất"
            unit="₫"
            series={[{ key: "revenue", name: "Doanh thu" }]}
            data={rows
              .slice(0, TOP)
              .map((row) => ({ label: row.title, values: { revenue: row.revenue } }))}
          />
        </MetricCard>
      )}
      <DataTable
        id="admin-course-revenue"
        label="Doanh thu theo khóa học"
        columns={columns}
        rows={loading ? undefined : rows}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/admin/revenue/orders?course=${row.id}`)}
        loading={loading}
        fetching={queries.some((query) => query.isFetching)}
        error={failed ? adminError(failed.error) : null}
        onRetry={() => queries.forEach((query) => query.isError && void query.refetch())}
        emptyTitle="Chưa có đơn hàng trong khoảng này"
      />
    </AdminPage>
  );
}
