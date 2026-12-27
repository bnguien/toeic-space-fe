import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { auditApi } from "../../api/audit-logs.api";
import { useAuditNames } from "../../hooks/useAuditNames";
import { actionName, auditTime } from "../../utils/audit";
import { Button, Modal } from "../ui";
import { AuditChanges } from "./AuditChanges";
import styles from "./audit.module.css";

interface Change {
  id: string;
  actorId: string;
  studentId?: string;
  action: string;
  changedAt: string;
  previousValue?: string | null;
  newValue?: string | null;
  reason?: string | null;
}

export function ClassAuditHistory({
  query,
}: {
  query: { isPending: boolean; isError: boolean; data?: Change[]; refetch: () => Promise<unknown> };
}) {
  const rows = query.data ?? [];
  const names = useAuditNames(
    rows.flatMap((row) => (row.studentId ? [row.actorId, row.studentId] : [row.actorId])),
  );
  if (query.isPending) return <p role="status">Đang tải lịch sử…</p>;
  if (query.isError)
    return (
      <div role="alert">
        Không tải được lịch sử. <Button onClick={() => void query.refetch()}>Thử lại</Button>
      </div>
    );
  if (!rows.length) return <p>Chưa có thay đổi nào.</p>;
  return (
    <div className={styles.history}>
      {rows.toReversed().map((row) => (
        <article key={row.id}>
          <strong>{actionName(row.action)}</strong> · {auditTime(row.changedAt)}
          <p>
            Người thực hiện:{" "}
            <span title={row.actorId}>{names.get(row.actorId) || row.actorId}</span>
          </p>
          {row.studentId && (
            <p>
              Học viên:{" "}
              <span title={row.studentId}>{names.get(row.studentId) || row.studentId}</span>
            </p>
          )}
          {row.reason && (
            <p>
              {row.studentId ? "Ghi chú" : "Lý do"}: {row.reason}
            </p>
          )}
          <AuditChanges previousValue={row.previousValue} newValue={row.newValue} />
        </article>
      ))}
    </div>
  );
}

export function AttendanceHistory({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "attendance-audit", sessionId],
    enabled: open,
    staleTime: 0,
    queryFn: async ({ signal }) =>
      (await auditApi.attendance(sessionId, signal)).map((row) => ({
        id: row.id,
        studentId: row.studentId,
        actorId: row.modifiedBy,
        changedAt: row.modifiedAt,
        action: row.action,
        reason: row.note,
        previousValue: JSON.stringify({ Attendance: row.previousStatus ?? null }),
        newValue: JSON.stringify({ Attendance: row.newStatus ?? null }),
      })),
  });
  return (
    <>
      <Button onClick={() => setOpen(true)}>Lịch sử điểm danh</Button>
      {open && (
        <Modal open title="Lịch sử điểm danh" onClose={() => setOpen(false)}>
          <ClassAuditHistory query={query} />
        </Modal>
      )}
    </>
  );
}
