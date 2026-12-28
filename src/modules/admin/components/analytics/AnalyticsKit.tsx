import type { ReactNode } from "react";

import type { MetricQuery } from "../../hooks/useAnalytics";
import { adminError } from "../../utils/administration";
import { PERIODS, formatPercent } from "../../utils/analytics";
import { Button, Card, EmptyState, Segmented } from "../ui";
import styles from "./analytics.module.css";

/** Reading period of the analytics and revenue pages, kept in the URL as `?days=`. */
export function PeriodFilter({
  value,
  onChange,
}: {
  value: number;
  onChange: (days: string) => void;
}) {
  return (
    <Segmented
      label="Khoảng thời gian"
      value={String(value)}
      options={PERIODS.map((days) => ({
        value: days as string,
        label: days === "365" ? "1 năm" : `${days} ngày`,
      }))}
      onChange={onChange}
    />
  );
}

export interface StatTile {
  key: string;
  label: string;
  /** Undefined while loading. */
  value: string | undefined;
  /** Both given: shows the change against the previous period. */
  current?: number | null;
  previous?: number | null;
  note?: ReactNode;
  icon?: ReactNode;
}

function Change({ current, previous }: { current: number; previous: number }) {
  if (!previous) return current ? <small>Kỳ trước chưa có</small> : <small>Bằng kỳ trước</small>;
  const change = (current - previous) / previous;
  if (!change) return <small>Bằng kỳ trước</small>;
  return (
    <small data-direction={change > 0 ? "up" : "down"}>
      {change > 0 ? "+" : "−"}
      {formatPercent(Math.abs(change))} so với kỳ trước
    </small>
  );
}

/** Key figures of a page. */
export function StatTiles({ label, items }: { label: string; items: StatTile[] }) {
  return (
    <section className={styles.tiles} aria-label={label}>
      {items.map((item) => (
        <div key={item.key} className={styles.tile}>
          <span className={styles.tileLabel}>
            {item.icon}
            {item.label}
          </span>
          <strong>
            {item.value ?? <span className={styles.skeleton} aria-label="Đang tải" />}
          </strong>
          {typeof item.current === "number" && typeof item.previous === "number" ? (
            <Change current={item.current} previous={item.previous} />
          ) : (
            item.note && <small>{item.note}</small>
          )}
        </div>
      ))}
    </section>
  );
}

/**
 * Card around one or more metrics: loading, error with retry, groups hidden for privacy and
 * "no data" look the same on every page. Children render only when there is something to show.
 */
export function MetricCard({
  title,
  action,
  span,
  queries,
  isEmpty,
  emptyTitle = "Chưa có dữ liệu trong khoảng này",
  children,
}: {
  title: string;
  action?: ReactNode;
  span?: "full";
  queries: MetricQuery[];
  /** Overrides the default check: every row of every metric has no value or is zero. */
  isEmpty?: boolean;
  emptyTitle?: string;
  children: ReactNode;
}) {
  const failed = queries.find((query) => query.isError);
  const loading = queries.some((query) => query.isPending);
  const suppressed = queries.some((query) => Boolean(query.data?.suppressed));
  const empty = isEmpty ?? queries.every((query) => !query.data?.rows.some((row) => row.value));

  return (
    <Card title={title} action={action} span={span}>
      {failed ? (
        <EmptyState
          title="Chưa tải được"
          description={adminError(failed.error)}
          image={false}
          action={
            <Button
              size="sm"
              onClick={() =>
                queries.filter((query) => query.isError).forEach((query) => void query.refetch())
              }
            >
              Thử lại
            </Button>
          }
        />
      ) : loading ? (
        <EmptyState title="Đang tải..." image={false} />
      ) : empty ? (
        <EmptyState
          title={suppressed ? "Chưa đủ dữ liệu" : emptyTitle}
          description={suppressed ? "Cần ít nhất 5 học viên khác nhau để hiển thị." : undefined}
          image={false}
        />
      ) : (
        <div
          className={styles.body}
          aria-busy={queries.some((query) => query.isFetching) || undefined}
        >
          {children}
          {suppressed && (
            <p className={styles.note}>Nhóm có dưới 5 học viên được ẩn để bảo vệ riêng tư.</p>
          )}
        </div>
      )}
    </Card>
  );
}
