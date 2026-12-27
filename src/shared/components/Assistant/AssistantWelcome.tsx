import type { LucideIcon } from "lucide-react";

import { AssistantAvatar } from "./AssistantAvatar";
import styles from "./Assistant.module.css";

export interface AssistantSuggestion {
  icon: LucideIcon;
  text: string;
}

/** Empty conversation: a greeting and a few sentences that work, one tap to send. */
export function AssistantWelcome({
  title,
  suggestions,
  onPick,
}: {
  title: string;
  suggestions: AssistantSuggestion[];
  onPick: (text: string) => void;
}) {
  return (
    <div className={styles.welcome}>
      <AssistantAvatar size="lg" />
      <p>{title}</p>
      <ul>
        {suggestions.map(({ icon: Icon, text }) => (
          <li key={text}>
            <button type="button" onClick={() => onPick(text)}>
              <Icon size={16} aria-hidden="true" />
              {text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
