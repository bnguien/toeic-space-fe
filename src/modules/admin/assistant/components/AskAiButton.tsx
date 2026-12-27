import { Sparkles } from "lucide-react";
import { useLocation } from "react-router-dom";

import { useAssistantChat } from "../hooks/useAssistantChat";
import { ASSISTANT_PATH } from "../utils/paths";
import styles from "./assistant.module.css";

/** "Hỏi AI" in the admin header: opens and closes the chat panel. */
export function AskAiButton() {
  const { open, setOpen, busy } = useAssistantChat();
  // The page already shows the conversation in full.
  if (useLocation().pathname === ASSISTANT_PATH) return null;
  return (
    <button
      type="button"
      className={styles.trigger}
      onClick={() => setOpen(!open)}
      data-busy={busy || undefined}
      aria-expanded={open}
      aria-label="Hỏi AI"
    >
      <Sparkles size={17} aria-hidden="true" />
      <span>Hỏi AI</span>
    </button>
  );
}
