import { Fragment, useContext, useEffect, useState } from "react";
import { ArrowRight, Check, CircleSlash, PencilLine, TriangleAlert, Undo2 } from "lucide-react";

import { Button, ButtonLink } from "@/shared/components/ui";

import { AssistantChatContext } from "../hooks/useAssistantChat";
import { formatNumber, type ActionChange, type AnswerAction } from "../utils/answerParser";
import styles from "./ActionCard.module.css";

/** Long lists stay foldable: the first rows are enough to recognise the change. */
const ROWS_SHOWN = 5;

/** True once `at` has passed. */
function usePassed(at: number | null): boolean {
  const [passed, setPassed] = useState(() => at !== null && at <= Date.now());
  useEffect(() => {
    if (at === null || passed) return;
    const timer = window.setTimeout(() => setPassed(true), Math.max(0, at - Date.now()));
    return () => window.clearTimeout(timer);
  }, [at, passed]);
  return passed;
}

/** One block per thing that changes, each with its fields: before → after. */
function Changes({ changes }: { changes: ActionChange[] }) {
  const [open, setOpen] = useState(false);
  const shown = open ? changes : changes.slice(0, ROWS_SHOWN);
  const several = new Set(changes.map((change) => change.entity)).size > 1;
  return (
    <>
      <dl className={styles.changes}>
        {shown.map((change, index) => (
          <Fragment key={index}>
            {several && change.entity !== shown[index - 1]?.entity && (
              <div className={styles.entity}>{change.entity}</div>
            )}
            <dt>{change.field}</dt>
            <dd>
              {change.before && <del>{change.before}</del>}
              {change.before && change.after && <ArrowRight size={13} aria-hidden="true" />}
              {change.after && <ins>{change.after}</ins>}
            </dd>
          </Fragment>
        ))}
      </dl>
      {changes.length > shown.length && (
        <button type="button" className={styles.more} onClick={() => setOpen(true)}>
          Xem thêm {changes.length - shown.length} dòng
        </button>
      )}
    </>
  );
}

/**
 * A change the assistant prepared: what will change, then Xác nhận or Huỷ. Once confirmed it folds to one line with
 * the page that shows the result and the way back.
 */
export function ActionCard({
  action,
  onNavigate,
}: {
  action: AnswerAction;
  onNavigate?: () => void;
}) {
  const chat = useContext(AssistantChatContext);
  const { token } = action;
  const state = (token && chat?.actions[token]) || { status: "ready" as const };
  const late = usePassed(action.expiresAt);
  const { result, error } = state;

  if (state.status === "done" || state.status === "undoing" || state.status === "undone") {
    const undone = state.status === "undone";
    return (
      <div className={styles.outcome} data-tone={undone ? undefined : "done"} role="status">
        {undone ? <Undo2 size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
        <div>
          <p>
            {undone ? `Đã hoàn tác. ${result?.summary ?? ""}` : result?.summary || action.title}
          </p>
          {result?.warning && <p className={styles.warning}>{result.warning}</p>}
          {error && <p className={styles.error}>{error}</p>}
          {!undone && (result?.page || result?.undoToken) && (
            <div className={styles.buttons}>
              {result.page && (
                <ButtonLink size="sm" to={result.page} onClick={onNavigate}>
                  Xem kết quả
                </ButtonLink>
              )}
              {token && result.undoToken && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Undo2 size={14} />}
                  disabled={state.status === "undoing"}
                  onClick={() => void chat?.undoAction(token)}
                >
                  {state.status === "undoing" ? "Đang hoàn tác…" : "Hoàn tác"}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const expired = state.status === "expired" || (state.status === "ready" && late);
  if (state.status === "cancelled" || expired) {
    return (
      <div className={styles.outcome} role="status">
        <CircleSlash size={16} aria-hidden="true" />
        <p>
          {state.status === "cancelled"
            ? `Đã huỷ «${action.title}», chưa thay đổi gì.`
            : error || "Bản soạn này đã hết hạn. Nhờ trợ lý soạn lại nhé."}
        </p>
      </div>
    );
  }

  const running = state.status === "running";
  return (
    <section className={styles.card} aria-label={`Chờ xác nhận: ${action.title}`}>
      <header>
        <PencilLine size={16} aria-hidden="true" />
        <strong>{action.title}</strong>
      </header>
      {action.summary && <p className={styles.summary}>{action.summary}</p>}
      {action.changes.length > 0 && <Changes changes={action.changes} />}
      {token && !action.reversible && (
        <p className={styles.warning}>
          <TriangleAlert size={14} aria-hidden="true" />
          Không hoàn tác được
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <footer>
        {action.redirect ? (
          <ButtonLink
            size="sm"
            variant="primary"
            icon={<ArrowRight size={15} />}
            to={action.redirect.path}
            onClick={onNavigate}
          >
            {action.redirect.title || "Mở trang"}
          </ButtonLink>
        ) : token && chat ? (
          <>
            <Button
              size="sm"
              variant="primary"
              icon={<Check size={15} />}
              disabled={running}
              onClick={() => void chat.confirmAction(token)}
            >
              {running ? "Đang làm…" : "Xác nhận"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={running}
              onClick={() => chat.cancelAction(token)}
            >
              Huỷ
            </Button>
          </>
        ) : null}
        {action.affected > 1 && (
          <span className={styles.count}>{formatNumber(action.affected)} mục</span>
        )}
      </footer>
    </section>
  );
}
