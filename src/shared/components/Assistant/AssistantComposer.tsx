import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Square } from "lucide-react";

import styles from "./Assistant.module.css";

interface AssistantComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (text: string) => void;
  busy: boolean;
  /** Shown instead of the send button while an answer is on its way. */
  onStop?: () => void;
  placeholder: string;
  maxLength: number;
  /** Puts the cursor in the box when it appears. */
  autoFocus?: boolean;
}

/** Question box that grows with its text: Enter sends, Shift+Enter starts a new line. */
export function AssistantComposer({
  value,
  onChange,
  onSubmit,
  busy,
  onStop,
  placeholder,
  maxLength,
  autoFocus = false,
}: AssistantComposerProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ready = !busy && value.trim() !== "";

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [value]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (ready) onSubmit(value.trim());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form className={styles.composer} onSubmit={submit}>
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label="Tin nhắn cho trợ lý"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {busy && onStop ? (
        <button key="stop" type="button" className={styles.send} aria-label="Dừng" onClick={onStop}>
          <Square size={12} fill="currentColor" aria-hidden="true" />
        </button>
      ) : (
        <button key="send" type="submit" className={styles.send} aria-label="Gửi" disabled={!ready}>
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
