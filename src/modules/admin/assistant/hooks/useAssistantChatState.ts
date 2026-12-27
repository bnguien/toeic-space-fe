import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { assistantApi, assistantError, isSpentPreview, TERMINAL } from "../api/assistant.api";
import type { ActionState, AssistantTurn, ChatMessage } from "../types/assistant.types";
import { answerToPlainText } from "../utils/answerParser";

const FAST_POLL_MS = 700;
const SLOW_POLL_MS = 1500;
const FAST_FOR_MS = 30_000;
const POLL_LIMIT_MS = 6 * 60_000;
const CONTEXT_TURNS = 6;
const CONTEXT_CHARS = 500;
const NO_ANSWER = "Mình chưa trả lời được câu này. Bạn thử hỏi lại theo cách khác nhé.";
const TOO_LONG = "Câu này đang lâu hơn bình thường, bạn thử hỏi lại sau ít phút nhé.";
const STOPPED = "Đã dừng câu này.";

let counter = 0;
const nextId = () => `m${Date.now().toString(36)}${(counter += 1)}`;

const OUTCOMES: Partial<Record<ActionState["status"], string>> = {
  done: "Đã xác nhận và làm xong",
  undone: "Đã làm rồi hoàn tác",
  cancelled: "Đã huỷ, không thay đổi gì",
};

/** What became of the changes prepared in an answer, so "làm lại cho lớp kia" is understood. */
const outcomesOf = (text: string, actions: Record<string, ActionState>) =>
  Object.entries(actions)
    .filter(([token]) => text.includes(token))
    .flatMap(([, state]) => OUTCOMES[state.status] ?? []);

/** The last turns the person can see, as plain text, so "còn Part 2 thì sao?" is understood. */
function contextOf(messages: ChatMessage[], actions: Record<string, ActionState>): AssistantTurn[] {
  return messages
    .filter((m) => m.role === "user" || m.status === "done" || m.status === "clarify")
    .slice(-CONTEXT_TURNS)
    .map((m) => ({
      role: m.role,
      text:
        m.role === "user"
          ? m.text.slice(0, CONTEXT_CHARS)
          : [
              (answerToPlainText(m.text) || m.text).slice(0, CONTEXT_CHARS - 40),
              ...outcomesOf(m.text, actions),
            ].join("\n"),
    }))
    .filter((turn) => turn.text.trim());
}

/**
 * Conversation with the assistant: send a question, wait for its answer, confirm or undo a change it prepared.
 * One instance lives in AssistantChatProvider so the panel and the page share it.
 */
export function useAssistantChatState() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actions, setActions] = useState<Record<string, ActionState>>({});
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  /** The question being answered; anything that comes back for another one is ignored. */
  const current = useRef<string | null>(null);

  useEffect(
    () => () => {
      current.current = null;
    },
    [],
  );

  const finish = useCallback((id: string, update: Partial<ChatMessage>) => {
    if (current.current !== id) return;
    current.current = null;
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, at: Date.now(), ...update } : m)));
    setBusy(false);
  }, []);

  /** Asks for the task until it ends, the person stops it or it takes too long. */
  const follow = useCallback(
    async (id: string, taskId: string) => {
      const startedAt = Date.now();
      while (current.current === id) {
        const { task } = await assistantApi.task(taskId);
        if (TERMINAL.has(task.status)) {
          const text = task.resultLines.join("\n").trim();
          finish(
            id,
            task.status === "done" && text
              ? { status: "done", text }
              : { status: "error", text: NO_ANSWER },
          );
          return;
        }
        const waited = Date.now() - startedAt;
        if (waited > POLL_LIMIT_MS) {
          finish(id, { status: "error", text: TOO_LONG });
          return;
        }
        await new Promise((resolve) => {
          window.setTimeout(resolve, waited < FAST_FOR_MS ? FAST_POLL_MS : SLOW_POLL_MS);
        });
      }
    },
    [finish],
  );

  const send = useCallback(
    async (raw: string, shown?: string) => {
      const text = raw.trim();
      if (!text || current.current) return;
      const id = nextId();
      const at = Date.now();
      current.current = id;
      setBusy(true);
      setMessages((list) => [
        ...list,
        { id: nextId(), role: "user", text, shown, at, status: "done" },
        { id, role: "assistant", text: "", at, status: "pending" },
      ]);
      try {
        const reply = await assistantApi.ask(text, contextOf(messages, actions));
        if (current.current !== id) return;
        if (reply.specialist) {
          const specialist = reply.specialist;
          setMessages((list) => list.map((m) => (m.id === id ? { ...m, specialist } : m)));
        }
        if (reply.taskId) {
          await follow(id, reply.taskId);
        } else if (reply.route === "clarify") {
          finish(id, {
            status: "clarify",
            text: reply.question || reply.reply,
            options: reply.options,
          });
        } else {
          finish(
            id,
            reply.reply
              ? { status: "done", text: reply.reply }
              : { status: "error", text: NO_ANSWER },
          );
        }
      } catch (error) {
        finish(id, { status: "error", text: assistantError(error) });
      }
    },
    [messages, actions, finish, follow],
  );

  const stop = useCallback(() => {
    if (current.current) finish(current.current, { status: "error", text: STOPPED });
  }, [finish]);

  const clear = useCallback(() => {
    if (current.current) return;
    setMessages([]);
    setActions({});
  }, []);

  const setAction = useCallback((token: string, state: ActionState) => {
    setActions((all) => ({ ...all, [token]: state }));
  }, []);

  /** Confirms a prepared change. The open pages read their data again, whatever it touched. */
  const confirmAction = useCallback(
    async (token: string) => {
      setAction(token, { status: "running" });
      try {
        const result = await assistantApi.execute(token);
        setAction(token, { status: "done", result });
        void client.invalidateQueries();
      } catch (error) {
        const message = assistantError(error);
        setAction(token, { status: isSpentPreview(error) ? "expired" : "ready", error: message });
      }
    },
    [client, setAction],
  );

  const cancelAction = useCallback(
    (token: string) => setAction(token, { status: "cancelled" }),
    [setAction],
  );

  const undoAction = useCallback(
    async (token: string) => {
      const result = actions[token]?.result;
      if (!result?.undoToken) return;
      setAction(token, { status: "undoing", result });
      try {
        const undone = await assistantApi.execute(result.undoToken);
        setAction(token, { status: "undone", result: undone });
        void client.invalidateQueries();
      } catch (error) {
        const spent = isSpentPreview(error);
        setAction(token, {
          status: "done",
          result: spent ? { ...result, undoToken: "" } : result,
          error: assistantError(error),
        });
      }
    },
    [actions, client, setAction],
  );

  return {
    /** Whether the panel is shown. */
    open,
    setOpen,
    messages,
    actions,
    busy,
    send,
    stop,
    clear,
    confirmAction,
    cancelAction,
    undoAction,
  };
}

export type AssistantChat = ReturnType<typeof useAssistantChatState>;
