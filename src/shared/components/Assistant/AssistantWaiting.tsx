import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

import styles from "./Assistant.module.css";

/** What to say after waiting this long, longest first. */
export type WaitingHint = readonly [afterMs: number, text: string];

const HINTS: readonly WaitingHint[] = [
  [45_000, "Câu này nhiều bước, đợi thêm chút nhé"],
  [20_000, "Gần xong rồi, đang kiểm tra lại số"],
  [8_000, "Đang tổng hợp câu trả lời"],
  [3_000, "Đang đọc dữ liệu"],
];

/** Steps that only say "busy": the hint replaces them. */
const GENERIC = new Set(["Đang suy nghĩ", "Đang tổng hợp kết quả"]);

function useElapsed(): number {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now - started;
}

/** Typing dots at first, then what is being done: finished steps ticked, the current one moving. */
export function AssistantWaiting({
  steps = [],
  hints = HINTS,
}: {
  steps?: string[];
  hints?: readonly WaitingHint[];
}) {
  const elapsed = useElapsed();
  const hint = hints.find(([after]) => elapsed >= after)?.[1];
  // The last few are enough: a long answer never becomes a log.
  const shown = steps.filter((step, index) => step.trim() !== steps[index - 1]?.trim()).slice(-3);
  if (hint) {
    if (shown.length && GENERIC.has(shown[shown.length - 1].trim())) shown.pop();
    shown.push(hint);
  }
  if (!shown.length) {
    return (
      <div className={styles.typing} role="status" aria-label="Trợ lý đang trả lời">
        <span />
        <span />
        <span />
      </div>
    );
  }
  return (
    <ol className={styles.steps} role="status" aria-label="Trợ lý đang trả lời">
      {shown.map((step, index) => {
        const current = index === shown.length - 1;
        return (
          <li key={index} data-current={current || undefined}>
            {current ? (
              <Loader2 size={14} aria-hidden="true" />
            ) : (
              <Check size={14} aria-hidden="true" />
            )}
            {step}
          </li>
        );
      })}
    </ol>
  );
}
