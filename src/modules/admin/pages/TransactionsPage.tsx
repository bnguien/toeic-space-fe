import { useState } from "react";
import { Banknote, Download, Link2, RefreshCw, TriangleAlert } from "lucide-react";

import { ordersApi, type AdminTransaction } from "../api/orders.api";
import { StatTiles } from "../components/analytics/AnalyticsKit";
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
  formatNumber,
  type Column,
} from "../components/ui";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import { useAdminTransactions } from "../hooks/useOrders";
import { adminError } from "../utils/administration";
import { formatVnd } from "../utils/analytics";
import { LIST_PERIODS, TRANSACTION_STATUS, labelOf, listFrom } from "../utils/orders";
import { formatDateTime } from "../utils/userManagement";

const EXPORT_LIMIT = 2000;

export function Component() {
  const table = useAdminTable();
  const view = ["matched", "review"].includes(table.get("view")) ? table.get("view") : "all";
  const days = table.get("days");
  const status = view === "review" ? table.get("status") : "";
  const filters = {
    ...table.filters,
    status: view === "matched" ? "Matched" : status || undefined,
    needsReview: view === "review" ? true : undefined,
    from: listFrom(days),
  };
  const transactions = useAdminTransactions(filters);
  const summary = transactions.data?.summary;
  const pagination = table.pagination(transactions.data?.totalCount);
  useLastPage(pagination, transactions.isSuccess && !transactions.isPlaceholderData);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");

  const exportCsv = async () => {
    setExporting(true);
    setNotice("");
    try {
      const { rows, truncated } = await collectPages(async (page) => {
        const result = await ordersApi.transactions({ ...filters, page, pageSize: 100 });
        return { items: result.items, totalPages: Math.ceil(result.totalCount / 100) };
      }, EXPORT_LIMIT);
      downloadCsv(
        "giao-dich",
        [
          { header: "Mã SePay", value: (row) => row.sePayId },
          { header: "Thời gian", value: (row) => formatDateTime(row.transactionAt) },
          { header: "Số tiền", value: (row) => row.amount },
          { header: "Đơn hàng", value: (row) => row.orderCode },
          { header: "Nội dung", value: (row) => row.transferMemo },
          { header: "Mã tham chiếu", value: (row) => row.bankReferenceCode },
          { header: "Trạng thái", value: (row) => labelOf(TRANSACTION_STATUS, row.status).label },
        ],
        rows,
      );
      if (truncated) setNotice(`Tệp chỉ gồm ${EXPORT_LIMIT} giao dịch mới nhất.`);
    } catch (error) {
      setNotice(adminError(error));
    } finally {
      setExporting(false);
    }
  };

  const columns: Column<AdminTransaction>[] = [
    {
      key: "time",
      header: "Giao dịch",
      locked: true,
      render: (row) => (
        <span className={styles.cell}>
          <strong>{formatDateTime(row.transactionAt)}</strong>
          <small>SePay #{row.sePayId}</small>
        </span>
      ),
    },
    {
      key: "amount",
      header: "Số tiền",
      align: "right",
      nowrap: true,
      render: (row) => <strong className={styles.amount}>{formatVnd(row.amount)}</strong>,
    },
    { key: "order", header: "Đơn hàng", render: (row) => row.orderCode ?? "—" },
    {
      key: "memo",
      header: "Nội dung chuyển khoản",
      render: (row) => <span className={styles.title}>{row.transferMemo ?? "—"}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => {
        const state = labelOf(TRANSACTION_STATUS, row.status);
        return (
          <Badge tone={state.tone} dot>
            {state.label}
          </Badge>
        );
      },
    },
    {
      key: "account",
      header: "Tài khoản nhận",
      defaultHidden: true,
      render: (row) => row.accountNumber,
    },
    {
      key: "reference",
      header: "Mã tham chiếu",
      defaultHidden: true,
      render: (row) => row.bankReferenceCode ?? "—",
    },
  ];

  return (
    <AdminPage eyebrow="Đơn hàng & Doanh thu" title="Giao dịch">
      {!transactions.isError && (
        <StatTiles
          label="Tổng hợp giao dịch"
          items={[
            {
              key: "amount",
              label: "Tiền đã khớp đơn",
              icon: <Banknote size={16} />,
              value: summary && formatVnd(summary.amount),
            },
            {
              key: "matched",
              label: "Giao dịch khớp đơn",
              icon: <Link2 size={16} />,
              value: summary && formatNumber(summary.matched),
            },
            {
              key: "review",
              label: "Cần đối soát",
              icon: <TriangleAlert size={16} />,
              value: summary && formatNumber(summary.needsReview),
            },
          ]}
        />
      )}
      <DataToolbar
        {...table.toolbar}
        placeholder="Tìm nội dung, mã tham chiếu, mã đơn"
        leading={
          <Segmented
            label="Trạng thái giao dịch"
            value={view}
            options={[
              { value: "all", label: "Tất cả" },
              { value: "matched", label: "Khớp đơn" },
              { value: "review", label: "Cần đối soát" },
            ]}
            onChange={(value) => table.update({ view: value === "all" ? "" : value, status: "" })}
          />
        }
        filters={[
          { key: "days", label: "Thời gian", value: days, options: LIST_PERIODS },
          ...(view === "review"
            ? [
                {
                  key: "status",
                  label: "Lý do",
                  value: status,
                  options: [
                    { value: "", label: "Tất cả" },
                    ...Object.entries(TRANSACTION_STATUS)
                      .filter(([value]) => value !== "Matched")
                      .map(([value, { label }]) => ({ value, label })),
                  ],
                },
              ]
            : []),
        ]}
        onFilterChange={table.set}
        onClearFilters={() => table.update({ days: "", status: "" })}
        actions={[
          {
            key: "export",
            label: exporting ? "Đang xuất…" : "Xuất CSV",
            icon: <Download size={16} />,
            disabled: exporting || !transactions.data?.totalCount,
            onSelect: () => void exportCsv(),
          },
          {
            key: "refresh",
            label: "Làm mới",
            icon: <RefreshCw size={16} />,
            onSelect: () => void transactions.refetch(),
          },
        ]}
      />
      {notice && <p role="status">{notice}</p>}
      <DataTable
        id="admin-transactions"
        label="Giao dịch ngân hàng"
        columns={columns}
        rows={transactions.data?.items}
        getRowId={(row) => row.id}
        onRowClick={(row) => row.orderId && table.set("order", row.orderId)}
        loading={transactions.isPending}
        fetching={transactions.isFetching}
        error={transactions.isError ? adminError(transactions.error) : null}
        onRetry={() => void transactions.refetch()}
        pagination={pagination}
        emptyTitle="Không có giao dịch phù hợp"
      />
      <OrderDetailDrawer id={table.get("order") || null} onClose={() => table.set("order", "")} />
    </AdminPage>
  );
}
