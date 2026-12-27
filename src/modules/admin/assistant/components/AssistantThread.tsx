import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

import {
  AssistantTurn,
  AssistantWaiting,
  AssistantWelcome,
  ChatThread,
  ChoiceButtons,
  UserTurn,
} from "@/shared/components/Assistant";
import { IconButton } from "@/shared/components/ui";

import { useAssistantChat } from "../hooks/useAssistantChat";
import type { ChatMessage } from "../types/assistant.types";
import { answerToPlainText } from "../utils/answerParser";
import { departmentLabel, SUGGESTIONS } from "../utils/departments";
import { AnswerView } from "./AnswerView";
import styles from "./assistant.module.css";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <IconButton
      size="sm"
      label={copied ? "Đã chép" : "Chép câu trả lời"}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(answerToPlainText(text) || text)
          .then(() => setCopied(true))
          .catch(() => undefined);
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </IconButton>
  );
}

/** Who answered: "Thu Ngân · Đơn hàng & doanh thu". */
function Specialist({ specialist }: { specialist: NonNullable<ChatMessage["specialist"]> }) {
  const department = departmentLabel(specialist.capability);
  return (
    <p className={styles.specialist}>
      <strong>{specialist.name || specialist.code}</strong>
      {department && ` · ${department}`}
    </p>
  );
}

/** The conversation, shown in the panel and on /admin/assistant. */
export function AssistantThread({ onNavigate }: { onNavigate?: () => void }) {
  const { messages, busy, send } = useAssistantChat();
  const threadRef = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1];

  // A new answer is read from its question down; while waiting, the end stays in view.
  useEffect(() => {
    if (!last) return;
    const turn = threadRef.current?.querySelector<HTMLElement>(`[data-message="${last.id}"]`);
    const question = turn?.previousElementSibling;
    if (last.status === "pending") turn?.scrollIntoView({ block: "end" });
    else if (turn && turn.offsetHeight > window.innerHeight * 0.6)
      question?.scrollIntoView({ block: "start" });
    else turn?.scrollIntoView({ block: "nearest" });
  }, [last]);

  if (!last) {
    return (
      <AssistantWelcome
        title="Bạn cần xem hay làm gì?"
        suggestions={SUGGESTIONS}
        onPick={(text) => void send(text)}
      />
    );
  }

  return (
    <ChatThread ref={threadRef}>
      {messages.map((message) => {
        if (message.role === "user") {
          return (
            <UserTurn
              key={message.id}
              id={message.id}
              text={message.shown ?? message.text}
              at={message.at}
            />
          );
        }
        // Only the newest answer can still be replied to.
        const open = message === last && !busy;
        const answered = message.status !== "pending";
        return (
          <AssistantTurn
            key={message.id}
            id={message.id}
            status={message.status}
            at={answered ? message.at : undefined}
            tools={message.status === "done" && <CopyButton text={message.text} />}
          >
            {message.specialist && <Specialist specialist={message.specialist} />}
            {answered ? (
              <AnswerView
                text={message.text}
                tone={message.status === "error" ? "error" : undefined}
                onNavigate={onNavigate}
                onChoose={open ? (choice) => void send(choice.message, choice.label) : undefined}
              />
            ) : (
              <AssistantWaiting />
            )}
            {message.status === "clarify" && !!message.options?.length && (
              <ChoiceButtons
                items={message.options.map((option) => ({ label: option, message: option }))}
                disabled={!open}
                onPick={(option) => void send(option.message)}
              />
            )}
          </AssistantTurn>
        );
      })}
    </ChatThread>
  );
}
