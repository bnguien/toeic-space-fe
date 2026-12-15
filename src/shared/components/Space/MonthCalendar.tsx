import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayKey } from "./space";
import styles from "./Space.module.css";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export interface CalendarItem {
  id: string;
  startAt: string;
  label: string;
  status: "Scheduled" | "Completed" | "Cancelled";
}

const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });
const monthTitle = new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" });

/** Month grid (Monday first) with every session of a day as a button. */
export function MonthCalendar({
  month,
  items,
  onMonth,
  onPickItem,
  filter,
}: {
  month: Date;
  items: CalendarItem[];
  onMonth: (month: Date) => void;
  onPickItem: (id: string) => void;
  /** Extra control before the month buttons. */
  filter?: ReactNode;
}) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const today = dayKey(new Date());
  const byDay = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const key = dayKey(new Date(item.startAt));
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
  const shift = (delta: number) =>
    onMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  return (
    <div className={styles.calendar}>
      <div className={styles.calHead}>
        <h2>{monthTitle.format(month).replace(/^./, (c) => c.toUpperCase())}</h2>
        {filter}
        <div className={styles.calNav}>
          <button type="button" onClick={() => shift(-1)} aria-label="Tháng trước">
            <ChevronLeft size={16} />
          </button>
          <button type="button" onClick={() => onMonth(new Date())}>
            Hôm nay
          </button>
          <button type="button" onClick={() => shift(1)} aria-label="Tháng sau">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className={styles.calGrid} role="grid" aria-label="Lịch tháng">
        {WEEKDAYS.map((name, index) => (
          <span
            key={name}
            className={styles.weekday}
            role="columnheader"
            data-weekend={index > 4 || undefined}
          >
            {name}
          </span>
        ))}
        {days.map((date) => {
          const key = dayKey(date);
          const list = byDay.get(key) ?? [];
          return (
            <div
              key={key}
              role="gridcell"
              className={styles.day}
              aria-label={`Ngày ${date.getDate()}/${date.getMonth() + 1}, ${list.length} buổi`}
              data-out={date.getMonth() !== month.getMonth() || undefined}
              data-today={key === today || undefined}
            >
              <span className={styles.dayNum}>{date.getDate()}</span>
              {list.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.chip}
                  data-status={item.status}
                  title={`${time.format(new Date(item.startAt))} · ${item.label}`}
                  onClick={() => onPickItem(item.id)}
                >
                  <b>{time.format(new Date(item.startAt))}</b>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
