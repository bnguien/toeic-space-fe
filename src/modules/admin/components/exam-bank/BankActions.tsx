import { useState } from "react";
import { useBankMutation } from "../../hooks/useExamBank";
import type { ContentStatus } from "../../types/exam-bank.types";
import { bankAuditPath, type BankAuditType } from "../../utils/audit";
import { Button, ButtonLink, ConfirmDialog } from "../ui";
import { bankError } from "./bankErrors";
import styles from "./BankEditor.module.css";

const labels: Record<ContentStatus, string> = {
  Draft: "Đưa về nháp",
  Active: "Xuất bản",
  Archived: "Lưu trữ",
};

interface Props {
  name: string;
  refreshing: boolean;
  detailKey: readonly string[];
  target: { type: BankAuditType; id: string };
  status?: ContentStatus;
  onStatus?: (status: ContentStatus) => Promise<unknown>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  deleteHint: string;
  onDeleted: () => void;
}

export function BankActions({
  name,
  refreshing,
  detailKey,
  target,
  status,
  onStatus,
  onEdit,
  onDelete,
  deleteHint,
  onDeleted,
}: Props) {
  const [action, setAction] = useState<ContentStatus | "delete" | null>(null);
  const mutation = useBankMutation(
    (next: ContentStatus | "delete") => (next === "delete" ? onDelete() : onStatus!(next)),
    detailKey,
  );
  const deleting = action === "delete";
  const label = !action || action === "delete" ? "Xóa" : labels[action];
  const close = () => {
    mutation.reset();
    setAction(null);
  };
  return (
    <div className={styles.actions}>
      <Button size="sm" variant="primary" disabled={refreshing} onClick={onEdit}>
        Chỉnh sửa
      </Button>
      {onStatus &&
        (Object.keys(labels) as ContentStatus[])
          .filter((next) => next !== status)
          .map((next) => (
            <Button key={next} size="sm" disabled={refreshing} onClick={() => setAction(next)}>
              {labels[next]}
            </Button>
          ))}
      <ButtonLink size="sm" to={bankAuditPath(target)}>
        Lịch sử
      </ButtonLink>
      <Button
        size="sm"
        variant="danger-outline"
        disabled={refreshing}
        onClick={() => setAction("delete")}
      >
        Xóa
      </Button>
      {action && (
        <ConfirmDialog
          open
          title={label}
          description={deleting ? `Xóa ${name}? ${deleteHint}` : `${label} · ${name}?`}
          confirmLabel={label}
          tone={deleting ? "danger" : "default"}
          pending={mutation.isPending}
          error={mutation.isError ? bankError(mutation.error) : null}
          onClose={close}
          onConfirm={() => {
            if (!mutation.isPending)
              mutation.mutate(action, {
                onSuccess: () => {
                  close();
                  if (deleting) onDeleted();
                },
              });
          }}
        />
      )}
    </div>
  );
}
