import { useState } from "react";
import { Badge, ButtonLink, EmptyState } from "@/modules/admin";
import {
  assignmentErrorMessage,
  assignmentKindLabels,
  availabilityLabels,
  formatDateTime,
  formatDueAt,
  useMyAssignments,
} from "@/modules/assignments";
import { cellStatusLabel, cellStatusTone } from "@/modules/teacher";
import { ErrorState, Segmented } from "@/shared/components/ui";
import { useStudentClassResults } from "../hooks/useStudentResults";
import { cellStatuses, isDone, sortWork } from "../utils/studentWork";
import styles from "./StudentAssignments.module.css";

type Filter = "all" | "todo" | "done";
const filters = [
  { value: "all", label: "Tất cả" },
  { value: "todo", label: "Chưa nộp" },
  { value: "done", label: "Đã nộp" },
] as const;

/** Work of one class for the student, with the state the gradebook gives it. */
export function StudentAssignments({ classId }: { classId: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const assignments = useMyAssignments(classId);
  // The gradebook knows what counts as done; without it, the list still works from its own flags.
  const results = useStudentClassResults(classId);
  const statusOf = cellStatuses(results.data);
  const visible = sortWork(assignments.data ?? [], statusOf).filter(
    (item) => filter === "all" || isDone(item, statusOf.get(item.id)) === (filter === "done"),
  );

  return (
    <section className={styles.panel} aria-label="Bài tập của lớp">
      <div className={styles.head}>
        <h2>Bài tập</h2>
        <Segmented label="Lọc bài tập" options={filters} value={filter} onChange={setFilter} />
      </div>
      {assignments.isPending ? (
        <p className={styles.state} role="status">
          Đang tải bài tập…
        </p>
      ) : assignments.isError ? (
        <ErrorState
          title={assignmentErrorMessage(assignments.error)}
          onRetry={() => void assignments.refetch()}
        />
      ) : !visible.length ? (
        <EmptyState
          framed
          title={
            filter === "todo"
              ? "Không còn bài tập nào cần nộp"
              : filter === "done"
                ? "Bạn chưa nộp bài tập nào"
                : "Lớp chưa có bài tập"
          }
        />
      ) : (
        <ul className={styles.list}>
          {visible.map((item) => {
            const status = statusOf.get(item.id);
            const done = isDone(item, status);
            return (
              <li key={item.id} className={styles.item}>
                <div className={styles.body}>
                  <strong>{item.title}</strong>
                  <small>
                    {assignmentKindLabels[item.kind]}
                    {item.kind !== "FileAssignment" &&
                      ` · ${item.questionCount} câu · ${item.durationMinutes} phút`}
                  </small>
                  <small>
                    {item.availability === "NotYetOpen"
                      ? `Mở lúc ${formatDateTime(item.availableFrom)}`
                      : formatDueAt(item.dueAt)}
                  </small>
                </div>
                {item.availability !== "Open" && !done ? (
                  <Badge tone="pearl">{availabilityLabels[item.availability]}</Badge>
                ) : status ? (
                  <Badge tone={cellStatusTone(status)}>{cellStatusLabel(status)}</Badge>
                ) : done ? (
                  <Badge tone="blue">Đã nộp</Badge>
                ) : null}
                <ButtonLink
                  size="sm"
                  variant={done || item.availability !== "Open" ? "default" : "primary"}
                  to={`/my-classes/${classId}/assignments/${item.id}`}
                  aria-label={`${done ? "Xem bài" : "Mở bài tập"} ${item.title}`}
                >
                  {done ? "Xem bài" : "Mở bài tập"}
                </ButtonLink>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
