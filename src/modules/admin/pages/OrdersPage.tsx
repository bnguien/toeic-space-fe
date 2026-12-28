import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";

import { ordersApi, type AdminOrder } from "../api/orders.api";
import { OrderDetailDrawer } from "../components/revenue/OrderDetailDrawer";
import styles from "../components/revenue/revenue.module.css";
import {
  AdminPage,
  Badge,
  DataTable,
  DataToolbar,
  Segmented,
  collectPages,
  downloadCsv,
  type Column,
} from "../components/ui";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import { useMetric } from "../hooks/useAnalytics";
import { useAuditNames } from "../hooks/useAuditNames";
import { useAdminOrders } from "../hooks/useOrders";
import { adminError } from "../utils/administration";
import { formatVnd, periodOf } from "../utils/analytics";
import { FULFILLMENT, LIST_PERIODS, ORDER_STATUS, labelOf, listFrom } from "../utils/orders";
import { formatDateTime } from "../utils/userManagement";

const EXPORT_LIMIT = 2000;
const VIEWS: Record<string, { status?: string; fulfillment?: string }> = {
  all: {},
  paid: { status: "Paid" },
  pending: { status: "Pending" },
  expired: { status: "Expired" },
  cancelled: { status: "Cancelled" },
  review: { status: "Paid", fulfillment: "NeedsReview" },
};

export function Component() {
  const table = useAdminTable();
  const view = table.get("view") in VIEWS ? table.get("view") : "all";
  const days = table.get("days");
  const courseId = table.get("course");
  const filters = {
    ...table.filters,
    ...VIEWS[view],
    courseId: courseId || undefined,
    from: listFrom(days),
  };
  const orders = useAdminOrders(filters);
  // Courses that were ordered in the last year, as choices of the course filter.
  const courses = useMetric("payment", {
    metric: "orders",
    by: ["course"],
    ...periodOf(365).current,
  });
  const names = useAuditNames(orders.data?.items.map((order) => order.userId) ?? []);
  const summary = orders.data?.summary;
  const pagination = table.pagination(orders.data?.totalCount);
  useLastPage(pagination, orders.isSuccess && !orders.isPlaceholderData);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");

  const courseOptions = (courses.data?.rows ?? []).flatMap((row) =>
    row.keys.course
      ? [
          {
            value: row.keys.course,
            label: courses.data?.labels[row.keys.course] ?? row.keys.course,
          },
        ]
      : [],
  );
  if (courseId && !courseOptions.some((option) => option.value === courseId)) {
    courseOptions.push({
      value: courseId,
      label: orders.data?.items[0]?.courseTitle ?? "Khóa học đã chọn",
    });
  }

  const exportCsv = async () => {
    setExporting(true);
    setNotice("");
    try {
      const { rows, truncated } = await collectPages(async (page) => {
        const result = await ordersApi.list({ ...filters, page, pageSize: 100 });
        return { items: result.items, totalPages: Math.ceil(result.totalCount / 100) };
      }, EXPORT_LIMIT);
      downloadCsv(
        "don-hang",
        [
          { header: "Mã đơn", value: (row) => row.orderCode },
          { header: "Người mua (ID)", value: (row) => row.userId },
          { header: "Khóa học", value: (row) => row.courseTitle ?? row.courseId },
          { header: "Giá gốc", value: (row) => row.originalAmount },
          { header: "Giảm", value: (row) => row.discountAmount },
          { header: "Thành tiền", value: (row) => row.finalAmount },
          { header: "Mã giảm giá", value: (row) => row.couponCode },
          { header: "Trạng thái", value: (row) => labelOf(ORDER_STATUS, row.status).label },
          { header: "Cấp quyền", value: (row) => labelOf(FULFILLMENT, row.fulfillment).label },
          { header: "Tạo lúc", value: (row) => formatDateTime(row.createdAt) },
          {
            header: "Thanh toán lúc",
            value: (row) => (row.paidAt ? formatDateTime(row.paidAt) : ""),
          },
        ],
        rows,
      );
      if (truncated) setNotice(`Tệp chỉ gồm ${EXPORT_LIMIT} đơn mới nhất.`);
    } catch (error) {
      setNotice(adminError(error));
    } finally {
      setExporting(false);
    }
  };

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
      key: "buyer",
      header: "Người mua",
      render: (row) => names.get(row.userId) ?? `${row.userId.slice(0, 8)}…`,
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
      render: (row) => (
        <span className={styles.cell}>
          <strong>{formatVnd(row.finalAmount)}</strong>
          {row.discountAmount > 0 && <small>Giảm {formatVnd(row.discountAmount)}</small>}
        </span>
      ),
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
    {
      key: "fulfillment",
      header: "Cấp quyền học",
      render: (row) => {
        if (row.status !== "Paid") return "—";
        const state = labelOf(FULFILLMENT, row.fulfillment);
        return <Badge tone={state.tone}>{state.label}</Badge>;
      },
    },
    {
      key: "paidAt",
      header: "Thanh toán lúc",
      defaultHidden: true,
      render: (row) => (row.paidAt ? formatDateTime(row.paidAt) : "—"),
    },
    {
      key: "coupon",
      header: "Mã giảm giá",
      defaultHidden: true,
      render: (row) => row.couponCode ?? "—",
    },
    {
      key: "reference",
      header: "Nội dung chuyển khoản",
      defaultHidden: true,
      render: (row) => row.paymentReference,
    },
  ];

  return (
    <AdminPage eyebrow="Đơn hàng & Doanh thu" title="Đơn hàng">
      <div className={styles.tabs}>
        <Segmented
          label="Trạng thái đơn"
          value={view}
          options={[
            { value: "all", label: "Tất cả", count: summary?.total },
            { value: "paid", label: "Đã thanh toán", count: summary?.paid },
            { value: "pending", label: "Chờ thanh toán", count: summary?.pending },
            { value: "expired", label: "Quá hạn", count: summary?.expired },
            { value: "cancelled", label: "Đã hủy", count: summary?.cancelled },
            { value: "review", label: "Cần xử lý", count: summary?.needsReview },
          ]}
          onChange={(value) => table.set("view", value === "all" ? "" : value)}
        />
      </div>
      <DataToolbar
        {...table.toolbar}
        placeholder="Tìm mã đơn, nội dung chuyển khoản, mã giảm giá"
        filters={[
          { key: "days", label: "Ngày tạo", value: days, options: LIST_PERIODS },
          {
            key: "course",
            label: "Khóa học",
            value: courseId,
            options: [{ value: "", label: "Tất cả" }, ...courseOptions],
          },
        ]}
        onFilterChange={table.set}
        onClearFilters={() => table.update({ days: "", course: "" })}
        actions={[
          {
            key: "export",
            label: exporting ? "Đang xuất…" : "Xuất CSV",
            icon: <Download size={16} />,
            disabled: exporting || !orders.data?.totalCount,
            onSelect: () => void exportCsv(),
          },
          {
            key: "refresh",
            label: "Làm mới",
            icon: <RefreshCw size={16} />,
            onSelect: () => void orders.refetch(),
          },
        ]}
      />
      {notice && <p role="status">{notice}</p>}
      <DataTable
        id="admin-orders"
        label="Đơn hàng"
        columns={columns}
        rows={orders.data?.items}
        getRowId={(row) => row.id}
        onRowClick={(row) => table.set("order", row.id)}
        activeRowId={table.get("order") || null}
        loading={orders.isPending}
        fetching={orders.isFetching}
        error={orders.isError ? adminError(orders.error) : null}
        onRetry={() => void orders.refetch()}
        pagination={pagination}
        emptyTitle="Không có đơn hàng phù hợp"
      />
      <OrderDetailDrawer id={table.get("order") || null} onClose={() => table.set("order", "")} />
    </AdminPage>
  );
}
