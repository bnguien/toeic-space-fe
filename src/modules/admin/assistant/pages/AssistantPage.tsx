import { SquarePen } from "lucide-react";

import { AdminPage, Button } from "../../components/ui";
import { AssistantBox } from "../components/AssistantBox";
import { AssistantThread } from "../components/AssistantThread";
import { useAssistantChat } from "../hooks/useAssistantChat";
import styles from "./AssistantPage.module.css";

/** Full-page assistant: the conversation only. */
export function AssistantPage() {
  const { messages, busy, clear } = useAssistantChat();
  return (
    <AdminPage
      title="Trợ lý AI"
      actions={
        messages.length > 0 && (
          <Button size="sm" icon={<SquarePen size={15} />} onClick={clear} disabled={busy}>
            Cuộc trò chuyện mới
          </Button>
        )
      }
    >
      <div className={styles.chat}>
        <div className={styles.thread}>
          <AssistantThread />
        </div>
        <div className={styles.composer}>
          <AssistantBox />
        </div>
      </div>
    </AdminPage>
  );
}
