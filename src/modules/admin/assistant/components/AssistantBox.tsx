import { useState } from "react";

import { AssistantComposer } from "@/shared/components/Assistant";

import { MAX_QUESTION_LENGTH } from "../api/assistant.api";
import { useAssistantChat } from "../hooks/useAssistantChat";

/** The question box bound to the shared conversation. */
export function AssistantBox() {
  const [draft, setDraft] = useState("");
  const { busy, send, stop } = useAssistantChat();
  return (
    <AssistantComposer
      autoFocus
      value={draft}
      onChange={setDraft}
      onSubmit={(text) => {
        setDraft("");
        void send(text);
      }}
      busy={busy}
      onStop={stop}
      placeholder="Hỏi số liệu hoặc nhờ làm một việc…"
      maxLength={MAX_QUESTION_LENGTH}
    />
  );
}
