import { Banknote, CreditCard, Download, Percent, Receipt, TicketPercent } from "lucide-react";

import type { AnalyticsRow } from "../api/analytics.api";
import {
  MetricCard,
  PeriodFilter,
  StatTiles,
  type StatTile,
} from "../components/analytics/AnalyticsKit";
import { RevenueTrendCard } from "../components/revenue/RevenueTrendCard";
import {
  AdminPage,
  Button,
  CardGrid,
  DataTable,
  DonutChart,
  LineChart,
  Section,
  downloadCsv,
  formatNumber,
  useListParams,
  type Column,
} from "../components/ui";
import { metricTotal, useMetric } from "../hooks/useAnalytics";
import { adminError } from "../utils/administration";
import {
  bucketKeys,
  bucketLabel,
  bucketOf,
  formatPercent,
  formatVnd,
  periodDays,
  periodOf,
  rowLabel,
  seriesOf,
} from "../utils/analytics";
import { DISCOUNT_SOURCE } from "../utils/orders";

const couponColumns: Column<AnalyticsRow>[] = [
  { key: "coupon", header: "Mã giảm giá", locked: true, render: (row) => row.keys.coupon },
  { key: "orders", header: "Số đơn", align: "right", render: (row) => formatNumber(row.n) },
  {
    key: "discount",
    header: "Tiền đã giảm",
    align: "right",
    nowrap: true,
    render: (row) => formatVnd(row.value),
  },
];

/** One figure for the period and for the equally long period before. */
function useCompared(metric: string, days: number) {
  const { current, previous } = periodOf(days);
  const now = useMetric("payment", { metric, ...current });
  const before = useMetric("payment", { metric, ...previous });
  return { now, before };
}

function tile(
  key: string,
  label: string,
  icon: StatTile["icon"],
  { now, before }: ReturnType<typeof useCompared>,
  format: (value: number | null | undefined) => string,
): StatTile {
  const value = metricTotal(now);
  return {
    key,
    label,
    icon,
    value: now.isError ? "—" : value === undefined ? undefined : format(value),
    current: value,
    previous: metricTotal(before),
  };
}

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current } = periodOf(days);
  const bucket = bucketOf(days);
  const keys = bucketKeys(bucket, current.from, current.to);

  const revenue = useCompared("revenue", days);
  const paid = useCompared("paid_orders", days);
  const average = useCompared("average_order_value", days);
  const discount = useCompared("discount_amount", days);
  const rate = useCompared("payment_rate", days);

  const series = { by: [bucket], ...current, limit: 500 };
  const revenueSeries = useMetric("payment", { metric: "revenue", ...series });
  const paidSeries = useMetric("payment", { metric: "paid_orders", ...series });
  const placedSeries = useMetric("payment", { metric: "orders", ...series });
  const sources = useMetric("payment", {
    metric: "paid_orders",
    by: ["discount_source"],
    ...current,
  });
  const coupons = useMetric("payment", {
    metric: "discount_amount",
    by: ["coupon"],
    ...current,
    limit: 50,
  });
  const couponRows = coupons.data?.rows.filter((row) => row.keys.coupon);

  const placedValues = seriesOf(placedSeries.data, bucket, keys, 0);
  const paidValues = seriesOf(paidSeries.data, bucket, keys, 0);
  const revenueValues = seriesOf(revenueSeries.data, bucket, keys, 0);
  const ready = revenueSeries.isSuccess && paidSeries.isSuccess && placedSeries.isSuccess;

  return (
    <AdminPage
      eyebrow="Đơn hàng & Doanh thu"
      title="Thống kê doanh thu"
      actions={
        <>
          <PeriodFilter value={days} onChange={(value) => list.set("days", value)} />
          <Button
            icon={<Download size={16} />}
            disabled={!ready}
            onClick={() =>
              downloadCsv(
                `thong-ke-doanh-thu-${days}-ngay`,
                [
                  { header: "Kỳ", value: (index) => keys[index] },
                  { header: "Doanh thu", value: (index) => revenueValues[index] },
                  { header: "Đơn đã thanh toán", value: (index) => paidValues[index] },
                  { header: "Đơn đã tạo", value: (index) => placedValues[index] },
                ],
                keys.map((_, index) => index),
              )
            }
          >
            Xuất CSV
          </Button>
        </>
      }
    >
      <StatTiles
        label="Chỉ số chính"
        items={[
          tile("revenue", "Doanh thu", <Banknote size={16} />, revenue, formatVnd),
          tile("paid", "Đơn đã thanh toán", <CreditCard size={16} />, paid, formatNumber),
          tile("average", "Trung bình / đơn", <Receipt size={16} />, average, formatVnd),
          tile("discount", "Đã giảm giá", <TicketPercent size={16} />, discount, formatVnd),
          tile("rate", "Tỷ lệ thanh toán", <Percent size={16} />, rate, formatPercent),
        ]}
      />
      <RevenueTrendCard days={days} />
      <CardGrid>
        <MetricCard title="Đơn tạo và đơn trả" queries={[placedSeries, paidSeries]}>
          <LineChart
            label="Số đơn tạo và số đơn thanh toán"
            unit="đơn"
            series={[
              { key: "placed", name: "Đã tạo" },
              { key: "paid", name: "Đã thanh toán" },
            ]}
            data={keys.map((key, index) => ({
              label: bucketLabel(key),
              values: { placed: placedValues[index], paid: paidValues[index] },
            }))}
          />
        </MetricCard>
        <MetricCard title="Nguồn giảm giá" queries={[sources]}>
          <DonutChart
            label="Đơn đã thanh toán theo nguồn giảm giá"
            unit="đơn"
            slices={(sources.data?.rows ?? []).map((row) => ({
              key: row.keys.discount_source ?? "",
              label: rowLabel(sources.data, row, "discount_source", DISCOUNT_SOURCE),
              value: row.value ?? 0,
            }))}
          />
        </MetricCard>
      </CardGrid>
      <Section title="Mã giảm giá đã dùng">
        <DataTable
          id="admin-coupon-usage"
          label="Mã giảm giá đã dùng"
          columns={couponColumns}
          rows={couponRows}
          getRowId={(row) => row.keys.coupon ?? ""}
          loading={coupons.isPending}
          fetching={coupons.isFetching}
          error={coupons.isError ? adminError(coupons.error) : null}
          onRetry={() => void coupons.refetch()}
          emptyTitle="Chưa có đơn nào dùng mã"
        />
      </Section>
    </AdminPage>
  );
}
