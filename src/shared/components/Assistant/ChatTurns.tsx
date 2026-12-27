import type { ReactNode, Ref } from "react";

import { timeText } from "@/shared/utils/datetime";

import { AssistantAvatar } from "./AssistantAvatar";
import styles from "./Assistant.module.css";

/** The turns of a conversation, oldest first. */
export function ChatThread({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} className={styles.thread} aria-live="polite">
      {children}
    </div>
  );
}

const Time = ({ at }: { at?: number }) =>
  at ? <time className={styles.time}>{timeText(new Date(at))}</time> : null;

export function UserTurn({ id, text, at }: { id: string; text: string; at?: number }) {
  return (
    <div className={styles.userTurn} data-message={id}>
      <p>{text}</p>
      <Time at={at} />
    </div>
  );
}

export function AssistantTurn({
  id,
  at,
  tools,
  status,
  children,
  ...props
}: {
  id?: string;
  at?: number;
  status?: string;
  /** Small buttons beside the time (copy…). */
  tools?: ReactNode;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <section
      className={styles.assistantTurn}
      data-message={id}
      data-status={status}
      aria-label={props["aria-label"]}
    >
      <AssistantAvatar />
      <div className={styles.turnBody}>
        {children}
        {(at || tools) && (
          <div className={styles.turnFoot}>
            <Time at={at} />
            {tools}
          </div>
        )}
      </div>
    </section>
  );
}
