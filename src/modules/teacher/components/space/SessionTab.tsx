import type { ReactNode } from "react";
import { EmptyState, classErrorMessage, type SessionView } from "@/modules/admin";
import { Select } from "@/shared/components/Select";
import { ErrorState } from "@/shared/components/ui";
import { sessionLabel } from "../../hooks/useClassAttendanceSessions";
import styles from "../TeacherClassSessions.module.css";

/** Attendance half of the class tab "Danh sách học sinh": pick a session, then its detail and attendance (`children`). */
export function SessionTab({
  sessions,
  selectedId,
  loading,
  error,
  onRetry,
  onSelect,
  children,
}: {
  sessions: SessionView[];
  selectedId: string | null;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onSelect: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <section className={styles.sessionTab} aria-labelledby="session-tab-title">
      <div className={styles.sessionPicker}>
        <h2 id="session-tab-title">Buổi học</h2>
        {sessions.length > 0 && (
          <Select
            aria-label="Chọn buổi học"
            value={selectedId ?? ""}
            options={sessions.map((item) => ({
              value: item.id,
              label: `${sessionLabel(item)}${item.status === "Cancelled" ? " (Đã hủy)" : ""}`,
            }))}
            onChange={onSelect}
          />
        )}
      </div>
      {selectedId ? (
        children
      ) : loading ? (
        <p role="status">Đang tải buổi học…</p>
      ) : error ? (
        <ErrorState title={classErrorMessage(error)} onRetry={onRetry} />
      ) : (
        <EmptyState
          framed
          title="Chưa có buổi học để điểm danh"
          description="Buổi học của lớp sẽ xuất hiện tại đây sau khi được lên lịch."
        />
      )}
    </section>
  );
}
