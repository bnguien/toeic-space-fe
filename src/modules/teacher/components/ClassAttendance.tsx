import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState, classErrorMessage } from "@/modules/admin";
import { Select } from "@/shared/components/Select";
import { ErrorState } from "@/shared/components/ui";
import { sessionLabel, useClassAttendanceSessions } from "../hooks/useClassAttendanceSessions";
import { SessionAttendance } from "./SessionAttendance";
import styles from "./ClassAssignments.module.css";

/** Attendance of one class, session by session; opens on the latest session that has started. */
export function ClassAttendance({
  classId,
  renderHistory,
}: {
  classId: string;
  renderHistory?: (sessionId: string) => ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const { query: sessions, held: choices, initial } = useClassAttendanceSessions(classId);
  const selected = choices.find((item) => item.id === params.get("session")) ?? initial;

  return (
    <section className={styles.panel} aria-label="Điểm danh lớp học">
      <div className={styles.heading}>
        <h2>Điểm danh</h2>
      </div>
      {sessions.isPending ? (
        <p className={styles.state} role="status">
          Đang tải buổi học…
        </p>
      ) : sessions.isError ? (
        <ErrorState
          title={classErrorMessage(sessions.error)}
          onRetry={() => void sessions.refetch()}
        />
      ) : !selected ? (
        <EmptyState
          framed
          title="Chưa có buổi học để điểm danh"
          description="Buổi học của lớp sẽ xuất hiện tại đây sau khi được lên lịch."
        />
      ) : (
        <>
          <Select
            aria-label="Chọn buổi học để điểm danh"
            value={selected.id}
            options={choices.map((item) => ({ value: item.id, label: sessionLabel(item) }))}
            onChange={(id) => {
              const next = new URLSearchParams(params);
              next.set("session", id);
              setParams(next, { replace: true });
            }}
          />
          {renderHistory?.(selected.id)}
          <SessionAttendance key={selected.id} sessionId={selected.id} cancelled={false} />
        </>
      )}
    </section>
  );
}
