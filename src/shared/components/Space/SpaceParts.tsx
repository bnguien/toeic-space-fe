import type { ReactNode } from "react";
import styles from "./Space.module.css";

/** Workspace: optional bar over [left | body]; the left and the full-height right column are optional. */
export function SpaceGrid({
  title,
  head,
  left,
  body,
  side,
  flush = false,
  large = false,
}: {
  /** Page heading for screen readers, when there is no bar. */
  title?: string;
  head?: ReactNode;
  left?: ReactNode;
  body: ReactNode;
  side?: ReactNode;
  flush?: boolean;
  /** Larger text and controls in the body (the pages of one class). */
  large?: boolean;
}) {
  return (
    <main
      className={styles.grid}
      data-two={side === undefined || undefined}
      data-no-left={!left || undefined}
    >
      {title && <h1 className={styles.srOnly}>{title}</h1>}
      {head && <header className={styles.head}>{head}</header>}
      {left && (
        <aside className={styles.left} aria-label="Chi tiết">
          {left}
        </aside>
      )}
      <section
        className={styles.body}
        data-flush={flush || undefined}
        data-large={large || undefined}
      >
        {body}
      </section>
      {side !== undefined && (
        <aside className={styles.side} aria-label="Thống kê">
          {side}
        </aside>
      )}
    </main>
  );
}

/** Progress ring; `value` is 0-100 or null (shown as "–"). */
export function Ring({ value, label }: { value: number | null; label?: string }) {
  const radius = 20;
  const length = 2 * Math.PI * radius;
  const shown = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <span className={styles.ring} role="img" aria-label={label ?? `${Math.round(shown)}%`}>
      <svg viewBox="0 0 46 46" aria-hidden="true">
        <circle className={styles.ringTrack} cx="23" cy="23" r={radius} />
        <circle
          className={styles.ringValue}
          cx="23"
          cy="23"
          r={radius}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - shown / 100)}
          strokeLinecap="round"
        />
      </svg>
      <b>{value === null ? "–" : `${Math.round(value)}%`}</b>
    </span>
  );
}
