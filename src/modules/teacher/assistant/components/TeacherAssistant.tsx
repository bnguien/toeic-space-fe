import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  HeartHandshake,
  LayoutList,
  RotateCw,
} from "lucide-react";
import { useLocation } from "react-router-dom";

import {
  AssistantAvatar,
  AssistantComposer,
  AssistantPanel,
  AssistantTurn,
  AssistantWaiting,
  AssistantWelcome,
  ChatThread,
  ChoiceButtons,
  UserTurn,
  type AssistantSuggestion,
  type WaitingHint,
} from "@/shared/components/Assistant";
import { Badge, Button } from "@/shared/components/ui";

import { AssignmentQuestionsDrawer } from "../../components/questions/AssignmentQuestionsDrawer";
import { MAX_MESSAGE_LENGTH } from "../api/teacherAssistant.api";
import { useTeacherAssistant } from "../hooks/useTeacherAssistant";
import type { DecisionBody } from "../utils/approvalModel";
import {
  choicesActive,
  type ApprovalItem,
  type ChatMessage,
  type SessionTiming,
  type TeacherAssistantPort,
} from "../utils/assistantSession";
import { pageContext, splitTeacherAnswer } from "../utils/teacherBlocks";
import { ApprovalCard } from "./ApprovalCard";
import { AssistantLinksContext, type QuestionSource } from "./assistantLinks";
import { TeacherAnswer } from "./TeacherAnswer";
import styles from "./TeacherAssistant.module.css";

const SUGGESTIONS: AssistantSuggestion[] = [
  { icon: LayoutList, text: "Tổng quan các lớp tôi đang dạy" },
  { icon: CalendarDays, text: "Lịch dạy tuần này" },
  { icon: ClipboardList, text: "Bài nào học sinh chưa nộp đủ?" },
  { icon: HeartHandshake, text: "Em nào đang cần hỗ trợ thêm?" },
];

const HINTS: readonly WaitingHint[] = [
  [60_000, "Hơi lâu hơn thường lệ, thầy/cô đợi thêm chút nhé"],
  [35_000, "Việc này nhiều bước, em làm sắp xong rồi"],
  [20_000, "Gần xong rồi, em đang kiểm tra lại"],
  [10_000, "Em đang xử lý, sắp có kết quả"],
  [4_000, "Thầy/cô chờ em chút nhé"],
];

/** Cards left from an earlier visit: one line above the conversation, so they never push a new answer away. */
function EarlierApprovals({
  approvals,
  render,
}: {
  approvals: ApprovalItem[];
  render: (approval: ApprovalItem) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const waiting = approvals.filter((approval) => !DECIDED.has(approval.state)).length;
  return (
    <section className={styles.earlier} aria-label="Việc từ lần trước">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{waiting ? `${waiting} việc chờ xác nhận từ trước` : "Đã xử lý việc từ trước"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && <div>{approvals.map(render)}</div>}
    </section>
  );
}

const DECIDED = new Set<ApprovalItem["state"]>(["approved", "rejected", "gone"]);

/**
 * The teacher's assistant: a floating button and its chat panel. Every message carries the current page (path and the
 * class, assignment, session or student it shows), so "lớp này" or "buổi này" is understood.
 */
export function TeacherAssistant({
  api,
  timing,
}: {
  /** Tests pass a fake; the app uses the Identity relay. */
  api?: TeacherAssistantPort;
  timing?: Partial<SessionTiming>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [questions, setQuestions] = useState<QuestionSource | null>(null);
  const { session, messages, approvals, busy } = useTeacherAssistant(api, timing);
  const location = useLocation();
  const endRef = useRef<HTMLDivElement>(null);
  const context = useMemo(
    () => pageContext(location.pathname, location.search),
    [location.pathname, location.search],
  );

  useEffect(() => {
    if (open) void session.refreshApprovals();
  }, [open, session]);

  const close = useCallback(() => setOpen(false), []);
  // On a phone the panel covers the page a link has just opened.
  const navigate = useCallback(() => {
    if (window.matchMedia?.("(max-width: 640px)").matches) setOpen(false);
  }, []);
  const links = useMemo(() => ({ showQuestions: setQuestions, navigate }), [navigate]);

  const send = (text: string) => {
    if (busy) return;
    setDraft("");
    void session.send(text.slice(0, MAX_MESSAGE_LENGTH), context);
  };
  const decide = (
    id: string,
    decision: "approve" | "reject",
    extra?: Omit<DecisionBody, "decision">,
  ) => void session.decide(id, decision, extra);

  const segments = useMemo(
    () => messages.filter((m) => m.role === "assistant").flatMap((m) => splitTeacherAnswer(m.text)),
    [messages],
  );
  const created = segments.flatMap((segment) => (segment.kind === "changes" ? segment.items : []));
  // A card named inside an answer is drawn there. The others follow the answer of the task that asked for them;
  // cards left from an earlier visit wait above the conversation.
  const inline = new Set(
    segments.flatMap((segment) => (segment.kind === "approval" ? (segment.approval.id ?? []) : [])),
  );
  const tasks = new Set(messages.flatMap((m) => m.taskId ?? []));
  const loose = approvals.filter((approval) => !inline.has(approval.id));
  const earlier = loose.filter((approval) => !approval.taskId || !tasks.has(approval.taskId));
  const current = approvals.length - earlier.length;
  const pending = approvals.filter((approval) => approval.state === "pending").length;
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView?.({ block: "end" });
  }, [open, messages, current]);
  const working = messages.some((m) => m.status === "pending" && m.taskId);

  const renderCard = (approval: ApprovalItem) => (
    <ApprovalCard
      key={approval.id}
      approval={approval}
      state={approval.state}
      error={approval.error}
      items={created}
      onDecide={(decision, extra) => decide(approval.id, decision, extra)}
    />
  );
  const renderAnswer = (text: string, tone?: "error") => (
    <TeacherAnswer
      text={text}
      tone={tone}
      busy={busy}
      approvals={approvals}
      items={created}
      onSend={send}
      onDecide={decide}
      onNavigate={navigate}
    />
  );

  const renderMessage = (message: ChatMessage) => {
    if (message.role === "user") {
      return <UserTurn key={message.id} id={message.id} text={message.text} at={message.at} />;
    }
    const cards = message.taskId ? loose.filter((a) => a.taskId === message.taskId) : [];
    const decided = cards.length > 0 && cards.every((card) => DECIDED.has(card.state));
    const pendingTurn = message.status === "pending";
    // The answer already lists what was done: the folded card would say it again.
    const reported =
      decided && splitTeacherAnswer(message.text).some((segment) => segment.kind === "changes");
    return (
      <AssistantTurn
        key={message.id}
        id={message.id}
        status={message.status}
        at={pendingTurn ? undefined : message.at}
      >
        {/* A decided card comes before the result it led to; a waiting one after "xác nhận bên dưới". */}
        {decided && !reported && cards.map(renderCard)}
        {message.text
          ? renderAnswer(message.text, message.status === "error" ? "error" : undefined)
          : message.preview && renderAnswer(message.preview)}
        {pendingTurn && <AssistantWaiting steps={message.steps} hints={HINTS} />}
        {message.status === "clarify" && !!message.options?.length && (
          <ChoiceButtons
            items={message.options.map((option) => ({ label: option, message: option }))}
            disabled={busy}
            onPick={(option) => send(option.message)}
          />
        )}
        {!!message.choices?.length && (
          <ChoiceButtons
            items={message.choices}
            disabled={!choicesActive(messages, message.id, busy)}
            onPick={(choice) => send(choice.message)}
          />
        )}
        {message.status === "timeout" && session.canResume(message.id) && (
          <Button size="sm" icon={<RotateCw size={14} />} onClick={() => session.resume()}>
            Kiểm tra lại
          </Button>
        )}
        {!decided && cards.map(renderCard)}
      </AssistantTurn>
    );
  };

  return (
    <AssistantLinksContext.Provider value={links}>
      {!open && (
        <button
          type="button"
          className={styles.fab}
          onClick={() => setOpen(true)}
          data-busy={busy || undefined}
          aria-label={pending ? `Trợ lý, ${pending} việc chờ xác nhận` : "Trợ lý"}
        >
          <AssistantAvatar size="md" />
          <span className={styles.fabLabel}>Trợ lý</span>
          {pending > 0 && (
            <Badge tone="mark" className={styles.fabBadge}>
              {pending}
            </Badge>
          )}
        </button>
      )}

      {open && (
        <AssistantPanel
          title="Trợ lý giáo viên"
          busy={busy}
          onClose={close}
          onNewChat={() => session.clear()}
          canStartNew={messages.length > 0}
          ignoreEscape={questions !== null}
          footer={
            <AssistantComposer
              autoFocus
              value={draft}
              onChange={setDraft}
              onSubmit={send}
              busy={busy}
              onStop={working ? () => session.cancel() : undefined}
              placeholder="Giao bài, điểm danh, xem điểm…"
              maxLength={MAX_MESSAGE_LENGTH}
            />
          }
        >
          {earlier.length > 0 && <EarlierApprovals approvals={earlier} render={renderCard} />}
          {messages.length === 0 ? (
            <AssistantWelcome
              title="Thầy/cô cần trợ lý giúp gì hôm nay?"
              suggestions={SUGGESTIONS}
              onPick={send}
            />
          ) : (
            <ChatThread>
              {messages.map(renderMessage)}
              <div ref={endRef} />
            </ChatThread>
          )}
        </AssistantPanel>
      )}
      {questions && (
        <AssignmentQuestionsDrawer source={questions} onClose={() => setQuestions(null)} />
      )}
    </AssistantLinksContext.Provider>
  );
}
