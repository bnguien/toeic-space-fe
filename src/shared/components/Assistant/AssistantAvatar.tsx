import mascot from "@/assets/mascot/oy2-hello.png";

import styles from "./Assistant.module.css";

/** The TOEIC Space shell, as the assistant's face. */
export function AssistantAvatar({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  return (
    <span className={styles.avatar} data-size={size} aria-hidden="true">
      <img src={mascot} alt="" draggable={false} />
    </span>
  );
}
