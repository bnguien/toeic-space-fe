import { useCallback } from "react";
import { Maximize2 } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { AssistantPanel } from "@/shared/components/Assistant";
import { IconButton } from "@/shared/components/ui";

import { useAssistantChat } from "../hooks/useAssistantChat";
import { ASSISTANT_PATH } from "../utils/paths";
import { AssistantBox } from "./AssistantBox";
import { AssistantThread } from "./AssistantThread";

/** The chat panel beside any admin page; same conversation as /admin/assistant. */
export function AssistantDock() {
  const { open, setOpen, busy, messages, clear } = useAssistantChat();
  const navigate = useNavigate();
  const onPage = useLocation().pathname === ASSISTANT_PATH;
  const close = useCallback(() => setOpen(false), [setOpen]);
  // On a phone the panel covers the page a link has just opened.
  const onNavigate = useCallback(() => {
    if (window.matchMedia("(max-width: 640px)").matches) setOpen(false);
  }, [setOpen]);

  if (!open || onPage) return null;
  return (
    <AssistantPanel
      title="Trợ lý AI"
      busy={busy}
      onClose={close}
      onNewChat={clear}
      canStartNew={messages.length > 0}
      actions={
        <IconButton
          label="Mở toàn trang"
          onClick={() => {
            close();
            void navigate(ASSISTANT_PATH);
          }}
        >
          <Maximize2 size={16} />
        </IconButton>
      }
      footer={<AssistantBox />}
    >
      <AssistantThread onNavigate={onNavigate} />
    </AssistantPanel>
  );
}
