import {
  MetricCard,
  PeriodFilter,
  StatTiles,
  type StatTile,
} from "../components/analytics/AnalyticsKit";
import {
  AdminPage,
  BarChart,
  CardGrid,
  formatNumber,
  LineChart,
  useListParams,
} from "../components/ui";
import { metricTotal, useMetric, type MetricQuery } from "../hooks/useAnalytics";
import {
  bucketKeys,
  bucketLabel,
  bucketOf,
  periodDays,
  periodOf,
  seriesOf,
} from "../utils/analytics";

const BANDS = Array.from({ length: 10 }, (_, index) =>
  index === 9 ? "900-990" : `${index * 100}-${index * 100 + 99}`,
);

/** Only full tests give a TOEIC score on the 990 scale. */
const FULL_TEST = { mode: "FullTest" };

function tile(key: string, label: string, query: MetricQuery, previous: MetricQuery): StatTile {
  const value = metricTotal(query);
  return {
    key,
    label,
    value: value === undefined && !query.isError ? undefined : formatNumber(value),
    current: value,
    previous: metricTotal(previous),
    note: query.isError ? "Chưa tải được" : undefined,
  };
}

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const { current, previous } = periodOf(days);
  const bucket = bucketOf(days);
  const keys = bucketKeys(bucket, current.from, current.to);
  const now = { ...current, filters: FULL_TEST };
  const before = { ...previous, filters: FULL_TEST };
  const perBucket = { ...now, by: [bucket], limit: 500 };

  const average = useMetric("assessment", { metric: "avg_score", ...now });
  const averageBefore = useMetric("assessment", { metric: "avg_score", ...before });
  const median = useMetric("assessment", { metric: "median_score", ...now });
  const medianBefore = useMetric("assessment", { metric: "median_score", ...before });
  const listening = useMetric("assessment", { metric: "avg_listening_score", ...now });
  const listeningBefore = useMetric("assessment", { metric: "avg_listening_score", ...before });
  const reading = useMetric("assessment", { metric: "avg_reading_score", ...now });
  const readingBefore = useMetric("assessment", { metric: "avg_reading_score", ...before });
  const gain = useMetric("assessment", { metric: "score_gain", ...now });

  const totalTrend = useMetric("assessment", { metric: "avg_score", ...perBucket });
  const listeningTrend = useMetric("assessment", { metric: "avg_listening_score", ...perBucket });
  const readingTrend = useMetric("assessment", { metric: "avg_reading_score", ...perBucket });
  const distribution = useMetric("assessment", {
    metric: "score_distribution",
    by: ["score_band"],
    ...now,
  });

  const total = seriesOf(totalTrend.data, bucket, keys, null);
  const listeningScores = seriesOf(listeningTrend.data, bucket, keys, null);
  const readingScores = seriesOf(readingTrend.data, bucket, keys, null);
  const bands = new Map(distribution.data?.rows.map((row) => [row.keys.score_band, row.value]));
  const gained = metricTotal(gain);

  return (
    <AdminPage
      eyebrow="Phân tích"
      title="Hiệu quả TOEIC"
      description="Đề đầy đủ đã nộp."
      actions={<PeriodFilter value={days} onChange={(value) => list.set("days", value)} />}
    >
      <StatTiles
        label="Điểm TOEIC"
        items={[
          tile("average", "Điểm trung bình", average, averageBefore),
          tile("median", "Điểm trung vị", median, medianBefore),
          tile("listening", "Listening", listening, listeningBefore),
          tile("reading", "Reading", reading, readingBefore),
          {
            key: "gain",
            label: "Mức tăng điểm",
            value:
              gained === undefined && !gain.isError
                ? undefined
                : `${typeof gained === "number" && gained > 0 ? "+" : ""}${formatNumber(gained)}`,
            note: gain.isError
              ? "Chưa tải được"
              : gain.data?.rows[0]?.n
                ? `${formatNumber(gain.data.rows[0].n)} học viên làm từ 2 lượt`
                : undefined,
          },
        ]}
      />

      <CardGrid>
        <MetricCard
          title="Điểm theo thời gian"
          span="full"
          queries={[totalTrend, listeningTrend, readingTrend]}
        >
          <LineChart
            label="Điểm trung bình theo thời gian"
            unit="điểm"
            series={[
              { key: "total", name: "Tổng" },
              { key: "listening", name: "Listening" },
              { key: "reading", name: "Reading" },
            ]}
            data={keys.map((key, index) => ({
              label: bucketLabel(key),
              values: {
                total: total[index],
                listening: listeningScores[index],
                reading: readingScores[index],
              },
            }))}
          />
        </MetricCard>
        <MetricCard title="Phân bố điểm" span="full" queries={[distribution]}>
          <BarChart
            label="Lượt làm bài theo khoảng điểm"
            unit="lượt"
            series={[{ key: "attempts", name: "Lượt làm bài" }]}
            data={BANDS.map((band) => ({
              label: band,
              // A band without a row has no attempts; a hidden one stays empty.
              values: { attempts: bands.has(band) ? (bands.get(band) ?? null) : 0 },
            }))}
          />
        </MetricCard>
      </CardGrid>
    </AdminPage>
  );
}
