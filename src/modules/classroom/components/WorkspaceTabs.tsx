import { useEffect, useRef, type ReactNode } from "react";
import { Segmented } from "@/shared/components/ui";
import styles from "./WorkspaceTabs.module.css";

export interface WorkspaceTab<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  /** Short fact after the label of a line tab, e.g. "2 cần nộp". */
  note?: string;
}

/** Section switcher of the admin and student class pages; `line` is the underlined page-wide bar. */
export function WorkspaceTabs<T extends string>({
  tabs,
  value,
  onChange,
  variant = "pills",
}: {
  tabs: readonly WorkspaceTab<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: "pills" | "line";
}) {
  const strip = useRef<HTMLDivElement>(null);

  // A deep link may open a section whose tab is off screen on a phone. Only the strip moves.
  useEffect(() => {
    const box = strip.current;
    const active = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !active) return;
    const offset = active.getBoundingClientRect().left - box.getBoundingClientRect().left;
    box.scrollLeft += offset - (box.clientWidth - active.offsetWidth) / 2;
  }, [value]);

  if (variant === "line")
    return (
      <div ref={strip} className={`${styles.scroll} ${styles.lineScroll}`}>
        <div className={styles.line} role="group" aria-label="Các mục của lớp học">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={tab.value === value}
              onClick={() => onChange(tab.value)}
            >
              {tab.icon}
              {tab.label}
              {tab.note && <small>· {tab.note}</small>}
            </button>
          ))}
        </div>
      </div>
    );

  return (
    <div ref={strip} className={styles.scroll}>
      <Segmented
        label="Các mục của lớp học"
        className={styles.tabs}
        options={tabs}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
