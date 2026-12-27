import { useState, type ReactNode } from "react";
import styles from "./ClassroomPosts.module.css";

const initials = (name: string, count: number) => {
  const words = name.trim().split(/\s+/);
  const letters = count === 1 ? [words[0]] : words.slice(-2);
  return (
    letters
      .map((word) => word?.[0] ?? "")
      .join("")
      .toUpperCase() || "?"
  );
};

/** Profile picture with an initial as fallback (also when the image fails to load). */
export function Avatar({
  name,
  url,
  icon,
  size = "md",
  tone,
}: {
  name: string;
  url?: string | null;
  icon?: ReactNode;
  size?: "sm" | "md";
  /** Square student-feed look with two initials; "teacher" is the yellow one. */
  tone?: "teacher" | "me" | "member";
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={styles.avatar}
      data-size={size}
      data-tone={tone}
      data-system={icon ? true : undefined}
      aria-hidden="true"
    >
      {icon ??
        (url && !failed ? (
          <img src={url} alt="" onError={() => setFailed(true)} />
        ) : (
          initials(name, tone ? 2 : 1)
        ))}
    </span>
  );
}
