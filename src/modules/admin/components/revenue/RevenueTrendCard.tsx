import { useMetric } from "../../hooks/useAnalytics";
import { bucketKeys, bucketLabel, bucketOf, periodOf, seriesOf } from "../../utils/analytics";
import { MetricCard, PeriodFilter } from "../analytics/AnalyticsKit";
import { BarChart } from "../ui";

/** Money received per day, week or month of the chosen period. */
export function RevenueTrendCard({
  days,
  onPeriod,
}: {
  days: number;
  /** Shows the period picker in the card. */
  onPeriod?: (days: string) => void;
}) {
  const { current } = periodOf(days);
  const bucket = bucketOf(days);
  const revenue = useMetric("payment", { metric: "revenue", by: [bucket], ...current, limit: 500 });
  const keys = bucketKeys(bucket, current.from, current.to);
  const values = seriesOf(revenue.data, bucket, keys, 0);

  return (
    <MetricCard
      title="Doanh thu"
      span="full"
      queries={[revenue]}
      action={onPeriod && <PeriodFilter value={days} onChange={onPeriod} />}
    >
      <BarChart
        label={`Doanh thu ${days} ngày qua`}
        unit="₫"
        height={220}
        series={[{ key: "revenue", name: "Doanh thu" }]}
        data={keys.map((key, index) => ({
          label: bucketLabel(key),
          values: { revenue: values[index] },
        }))}
      />
    </MetricCard>
  );
}
