import styles from "./Assistant.module.css";

export interface ChoiceItem {
  label: string;
  /** Sent as the next message. */
  message: string;
}

/** Answers to a question the assistant asked back. "list": full rows, for long labels such as names and dates. */
export function ChoiceButtons({
  items,
  question,
  layout = "chips",
  disabled,
  onPick,
}: {
  items: ChoiceItem[];
  question?: string;
  layout?: "chips" | "list";
  disabled: boolean;
  onPick: (item: ChoiceItem) => void;
}) {
  return (
    <div className={styles.choiceBlock}>
      {question && <p>{question}</p>}
      <div className={styles.choices} data-layout={layout} role="group" aria-label="Lựa chọn">
        {items.map((item, index) => (
          <button
            key={`${item.label}-${index}`}
            type="button"
            disabled={disabled}
            onClick={() => onPick(item)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
