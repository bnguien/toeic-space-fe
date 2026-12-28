import {
  MetricCard,
  PeriodFilter,
  StatTiles,
  type StatTile,
} from "../components/analytics/AnalyticsKit";
import {
  AdminPage,
  BarChart,
  Breakdown,
  CardGrid,
  formatNumber,
  LineChart,
  Segmented,
  useListParams,
} from "../components/ui";
import { metricTotal, useMetric, type MetricQuery } from "../hooks/useAnalytics";
import {
  bucketKeys,
  bucketLabel,
  bucketOf,
  formatPercent,
  formatSeconds,
  periodOf,
  periodDays,
  rowLabel,
} from "../utils/analytics";
import { ROLE_LABELS, STATUS_COLORS, STATUS_LABELS } from "../utils/userManagement";

const VIEWS = { study: "Học tập", content: "Nội dung", accounts: "Tài khoản" };
type View = keyof typeof VIEWS;

const KINDS = { Flashcard: "Flashcard", Quiz: "Quiz", Reel: "Reel" };

const ACTIVITIES = {
  vocabulary_reviews: "Ôn từ vựng",
  dictation_attempts: "Dictation",
  grammar_attempts: "Ngữ pháp",
  video_watches: "Video",
  news_reads: "Đọc báo",
};
type Activity = keyof typeof ACTIVITIES;

const ROLE_COLORS: Record<string, string> = {
  User: "var(--theme)",
  Teacher: "var(--theme-light)",
  Admin: "var(--theme-strong)",
};

const formatMinutes = (value: number | null | undefined) =>
  formatSeconds(typeof value === "number" ? value * 60 : value);

function tile(
  key: string,
  label: string,
  query: MetricQuery,
  previous?: MetricQuery,
  format: (value: number | null | undefined) => string = formatNumber,
): StatTile {
  const value = metricTotal(query);
  return {
    key,
    label,
    value: value === undefined && !query.isError ? undefined : format(value),
    current: value,
    previous: previous && metricTotal(previous),
    note: query.isError ? "Chưa tải được" : undefined,
  };
}

/** Counts per bucket: a bucket without a row is zero, a hidden one stays empty. */
function countSeries(query: MetricQuery, bucket: string, keys: string[], kind?: string) {
  const rows = query.data?.rows.filter((row) => !kind || row.keys.kind === kind);
  const values = new Map(rows?.map((row) => [row.keys[bucket], row.value]));
  const missing = query.isPlaceholderData ? null : 0;
  return keys.map((key) => (values.has(key) ? (values.get(key) ?? null) : missing));
}

function useBuckets(days: number) {
  const { current, previous } = periodOf(days);
  const bucket = bucketOf(days);
  return {
    current,
    previous,
    bucket,
    keys: bucketKeys(bucket, current.from, current.to),
    perBucket: { ...current, by: [bucket], limit: 500 },
  };
}

function StudyView({ days }: { days: number }) {
  const { current, previous, bucket, keys, perBucket } = useBuckets(days);
  const learners = useMetric("content", { metric: "active_learners", ...current });
  const learnersBefore = useMetric("content", { metric: "active_learners", ...previous });
  const sessions = useMetric("content", { metric: "study_sessions", ...current });
  const sessionsBefore = useMetric("content", { metric: "study_sessions", ...previous });
  const time = useMetric("content", { metric: "study_time", ...current });
  const timeBefore = useMetric("content", { metric: "study_time", ...previous });
  const returning = useMetric("assessment", { metric: "returning_rate", ...current });
  const returningBefore = useMetric("assessment", { metric: "returning_rate", ...previous });
  const retention = useMetric("assessment", { metric: "retention_7d", ...current });
  const retentionBefore = useMetric("assessment", { metric: "retention_7d", ...previous });

  const learnerTrend = useMetric("content", { metric: "active_learners", ...perBucket });
  const sessionTrend = useMetric("content", {
    metric: "study_sessions",
    ...perBucket,
    by: [bucket, "kind"],
  });

  const active = countSeries(learnerTrend, bucket, keys);
  const kinds = Object.entries(KINDS).map(([key, name]) => ({
    key,
    name,
    values: countSeries(sessionTrend, bucket, keys, key),
  }));

  return (
    <>
      <StatTiles
        label="Hoạt động học"
        items={[
          tile("learners", "Học viên hoạt động", learners, learnersBefore),
          tile("sessions", "Phiên học từ vựng", sessions, sessionsBefore),
          tile("time", "Thời gian học từ vựng", time, timeBefore, formatMinutes),
          tile("returning", "Làm bài từ 2 ngày", returning, returningBefore, formatPercent),
          tile("retention", "Quay lại sau 7 ngày", retention, retentionBefore, formatPercent),
        ]}
      />
      <CardGrid>
        <MetricCard title="Học viên hoạt động" queries={[learnerTrend]}>
          <LineChart
            label="Học viên hoạt động theo thời gian"
            unit="học viên"
            series={[{ key: "learners", name: "Học viên" }]}
            data={keys.map((key, index) => ({
              label: bucketLabel(key),
              values: { learners: active[index] },
            }))}
          />
        </MetricCard>
        <MetricCard title="Phiên học từ vựng" queries={[sessionTrend]}>
          <BarChart
            label="Phiên học từ vựng theo chế độ"
            stacked
            series={kinds}
            data={keys.map((key, index) => ({
              label: bucketLabel(key),
              values: Object.fromEntries(kinds.map((kind) => [kind.key, kind.values[index]])),
            }))}
          />
        </MetricCard>
      </CardGrid>
    </>
  );
}

/** Keyed by activity, so one activity's figures never show under another's name. */
function ActivityTrend({
  days,
  activity,
  onChange,
}: {
  days: number;
  activity: Activity;
  onChange: (activity: Activity) => void;
}) {
  const { bucket, keys, perBucket } = useBuckets(days);
  const trend = useMetric("content", { metric: activity, ...perBucket });
  const values = countSeries(trend, bucket, keys);

  return (
    <MetricCard
      title="Theo thời gian"
      queries={[trend]}
      action={
        <Segmented
          label="Hoạt động"
          value={activity}
          options={Object.entries(ACTIVITIES).map(([value, label]) => ({
            value: value as Activity,
            label,
          }))}
          onChange={onChange}
        />
      }
    >
      <BarChart
        label={`${ACTIVITIES[activity]} theo thời gian`}
        unit="lượt"
        series={[{ key: "count", name: ACTIVITIES[activity] }]}
        data={keys.map((key, index) => ({
          label: bucketLabel(key),
          values: { count: values[index] },
        }))}
      />
    </MetricCard>
  );
}

function ContentView({
  days,
  activity,
  onActivity,
}: {
  days: number;
  activity: Activity;
  onActivity: (activity: Activity) => void;
}) {
  const { current, previous } = periodOf(days);
  const reviews = useMetric("content", { metric: "vocabulary_reviews", ...current });
  const reviewsBefore = useMetric("content", { metric: "vocabulary_reviews", ...previous });
  const dictation = useMetric("content", { metric: "dictation_attempts", ...current });
  const grammar = useMetric("content", { metric: "grammar_attempts", ...current });
  const grammarBefore = useMetric("content", { metric: "grammar_attempts", ...previous });
  const videos = useMetric("content", { metric: "video_watches", ...current });
  const videosBefore = useMetric("content", { metric: "video_watches", ...previous });
  const news = useMetric("content", { metric: "news_reads", ...current });
  const newsBefore = useMetric("content", { metric: "news_reads", ...previous });

  return (
    <>
      <StatTiles
        label="Hoạt động theo nội dung"
        items={[
          tile("reviews", "Lượt ôn từ vựng", reviews, reviewsBefore),
          // Only the latest attempt of a sentence is stored, so earlier periods shrink: no change.
          tile("dictation", "Câu Dictation", dictation),
          tile("grammar", "Bài ngữ pháp", grammar, grammarBefore),
          tile("videos", "Video đã mở", videos, videosBefore),
          tile("news", "Bài báo đã mở", news, newsBefore),
        ]}
      />
      <ActivityTrend key={activity} days={days} activity={activity} onChange={onActivity} />
    </>
  );
}

function AccountsView({ days }: { days: number }) {
  const { current, bucket, keys, perBucket } = useBuckets(days);
  // Old sign-ins are purged after about a week, so they are not compared with the previous period.
  const logins = useMetric("identity", { metric: "logins", ...current });
  const loginUsers = useMetric("identity", { metric: "login_users", ...current });
  // Snapshots at the end of the period: these metrics take `to` only.
  const total = useMetric("identity", { metric: "total_accounts", to: current.to });
  const inactive = useMetric("identity", { metric: "inactive_accounts", to: current.to });

  const loginTrend = useMetric("identity", { metric: "logins", ...perBucket });
  const userTrend = useMetric("identity", { metric: "login_users", ...perBucket });
  const roles = useMetric("identity", { metric: "account_role_mix", by: ["role"] });
  const statuses = useMetric("identity", { metric: "account_status_mix", by: ["status"] });

  const loginCounts = countSeries(loginTrend, bucket, keys);
  const userCounts = countSeries(userTrend, bucket, keys);
  const segments = (
    query: MetricQuery,
    dimension: string,
    names: Record<string, string>,
    colors: Record<string, string>,
  ) =>
    (query.data?.rows ?? []).map((row) => ({
      key: row.keys[dimension] ?? "none",
      label: rowLabel(query.data, row, dimension, names),
      value: row.value ?? 0,
      color: colors[row.keys[dimension] ?? ""] ?? "var(--ui-divider)",
    }));

  return (
    <>
      <StatTiles
        label="Tài khoản"
        items={[
          tile("logins", "Lượt đăng nhập", logins),
          tile("login-users", "Tài khoản đăng nhập", loginUsers),
          tile("total", "Tổng tài khoản", total),
          tile("inactive", "Vắng 30 ngày", inactive),
        ]}
      />
      <CardGrid layout="wide-left">
        <MetricCard title="Đăng nhập" queries={[loginTrend, userTrend]}>
          <LineChart
            label="Đăng nhập theo thời gian"
            series={[
              { key: "logins", name: "Lượt đăng nhập" },
              { key: "users", name: "Tài khoản" },
            ]}
            data={keys.map((key, index) => ({
              label: bucketLabel(key),
              values: { logins: loginCounts[index], users: userCounts[index] },
            }))}
          />
        </MetricCard>
        <MetricCard title="Tài khoản hiện có" queries={[roles, statuses]}>
          <Breakdown
            rows={[
              {
                key: "roles",
                title: "Vai trò",
                segments: segments(roles, "role", ROLE_LABELS, ROLE_COLORS),
              },
              {
                key: "statuses",
                title: "Trạng thái",
                segments: segments(statuses, "status", STATUS_LABELS, STATUS_COLORS),
              },
            ]}
          />
        </MetricCard>
      </CardGrid>
    </>
  );
}

export function Component() {
  const list = useListParams();
  const days = periodDays(list.get("days"));
  const view = Object.keys(VIEWS).find((key) => key === list.get("view")) as View | undefined;
  const activity = Object.keys(ACTIVITIES).find((key) => key === list.get("activity")) as
    Activity | undefined;
  const shown = view ?? "study";

  return (
    <AdminPage
      eyebrow="Phân tích"
      title="Hành vi người dùng"
      actions={<PeriodFilter value={days} onChange={(value) => list.set("days", value)} />}
    >
      <div>
        <Segmented
          label="Nhóm số liệu"
          value={shown}
          options={Object.entries(VIEWS).map(([value, label]) => ({ value: value as View, label }))}
          onChange={(value) => list.set("view", value)}
        />
      </div>
      {shown === "study" && <StudyView days={days} />}
      {shown === "content" && (
        <ContentView
          days={days}
          activity={activity ?? "vocabulary_reviews"}
          onActivity={(value) => list.set("activity", value)}
        />
      )}
      {shown === "accounts" && <AccountsView days={days} />}
    </AdminPage>
  );
}
