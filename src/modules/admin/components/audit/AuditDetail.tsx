import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Clock3,
  Copy,
  FileClock,
  History,
  ListFilter,
  LockKeyhole,
  MessageSquareText,
  ScanLine,
  UserRound,
  UserRoundCog,
} from "lucide-react";
import { auditServices, type AuditService, type AuditSummary } from "../../api/audit-logs.api";
import { auditDetailOptions } from "../../hooks/auditDetailOptions";
import type { AuditDirectory } from "../../hooks/useAuditNames";
import { apiErrorMessage } from "../../utils/apiError";
import {
  actionName,
  auditTargetName,
  auditTime,
  auditZone,
  bankContext,
  changes,
  currentQuestionContext,
  isUserTarget,
  relatedBankHistory,
} from "../../utils/audit";
import { Button, Drawer, IconButton } from "../ui";
import styles from "./AuditDetail.module.css";

interface DetailProps {
  service: AuditService;
  row: AuditSummary;
  directory: AuditDirectory;
  viewerId?: string;
  onFilter: (criteria: { actorId: string } | { entityType: string; entityId: string }) => void;
  close: () => void;
}

function Identifier({ label, id }: { label: string; id: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setMessage("Đã sao chép");
    } catch {
      setMessage("Hãy chọn mã để sao chép thủ công.");
    }
  }
  return (
    <div className={styles.identifier}>
      <code>{id}</code>
      <IconButton
        label={`Sao chép mã ${label}`}
        onClick={() => void copy()}
        onBlur={() => setMessage("")}
      >
        {message === "Đã sao chép" ? <Check size={15} /> : <Copy size={15} />}
      </IconButton>
      <span role="status">{message}</span>
    </div>
  );
}

function AccountName({ id, directory }: { id: string; directory: AuditDirectory }) {
  const name = directory.names.get(id);
  if (directory.pending.has(id)) return <span role="status">Đang tải tên…</span>;
  if (!name) return "Chưa có tên tài khoản";
  return (
    <Link to={`/admin/system/users?user=${encodeURIComponent(id)}`} title="Mở hồ sơ tài khoản">
      {name}
    </Link>
  );
}

function ContextRows({ rows }: { rows: ReturnType<typeof bankContext> }) {
  return (
    <dl className={styles.context}>
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Comparison({ rows }: { rows: ReturnType<typeof changes> }) {
  const visible = rows.filter((row) => !row.hidden);
  const hidden = rows.filter((row) => row.hidden);
  return (
    <section className={styles.section}>
      <h3>Nội dung thay đổi {rows.length > 0 && <span>{rows.length} trường</span>}</h3>
      {!rows.length && <p>Nhật ký này không có dữ liệu trước và sau để đối chiếu.</p>}
      {visible.length > 0 && (
        <div className={styles.comparison}>
          <div className={styles.head} aria-hidden="true">
            <span>Trường</span>
            <span>Trước</span>
            <span>Sau</span>
          </div>
          {visible.map(({ key, label, before, after }) => (
            <div
              key={key}
              className={styles.change}
              data-tag={key === "Role" || key === "Status" || undefined}
            >
              <strong>{label}</strong>
              <div>
                <small>Trước</small>
                <span>{before}</span>
              </div>
              <ArrowRight size={16} aria-hidden="true" />
              <div>
                <small>Sau</small>
                <span>{after}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {hidden.length > 0 && (
        <div className={styles.hidden}>
          <LockKeyhole size={18} aria-hidden="true" />
          <div>
            <strong>Đã thay đổi · Nội dung được ẩn</strong>
            <ul>
              {hidden.map((row) => (
                <li key={row.key}>{row.label}</li>
              ))}
            </ul>
            <p>Nhật ký chỉ ghi tên trường đã sửa, không lưu giá trị trước và sau.</p>
          </div>
        </div>
      )}
    </section>
  );
}

export function AuditDetail({ service, row, directory, viewerId, onFilter, close }: DetailProps) {
  const detail = useQuery(auditDetailOptions(service, row.id, viewerId));
  const account = isUserTarget(service, row);
  const bank = service === "assessment";
  const record = detail.isSuccess ? detail.data : undefined;
  const related = bank ? relatedBankHistory(record?.previousValue, record?.newValue) : [];
  const context = bank ? bankContext(record?.previousValue, record?.newValue) : [];
  const current = bank && row.entityType === "ToeicQuestion" ? record?.currentContext : null;
  const title = actionName(row.action);
  const target = account ? "Tài khoản bị tác động" : "Đối tượng bị tác động";
  return (
    <Drawer
      open
      size="lg"
      title={title}
      subtitle={auditServices[service]}
      leading={
        <span className={styles.icon}>
          <FileClock size={23} aria-hidden="true" />
        </span>
      }
      onClose={close}
    >
      <div className={styles.time}>
        <Clock3 size={16} aria-hidden="true" />
        <strong>{auditTime(row.occurredAt)}</strong>
        <span>{auditZone(row.occurredAt)}</span>
      </div>
      <div className={styles.parties}>
        <section>
          <h3>
            <UserRoundCog size={17} aria-hidden="true" />
            Người thực hiện
          </h3>
          <strong>
            <AccountName id={row.actorId} directory={directory} />
          </strong>
          <Identifier label="người thực hiện" id={row.actorId} />
          <Button
            size="sm"
            icon={<ListFilter size={14} />}
            onClick={() => onFilter({ actorId: row.actorId })}
          >
            Lọc theo người thực hiện
          </Button>
        </section>
        <section>
          <h3>
            {account ? (
              <UserRound size={17} aria-hidden="true" />
            ) : (
              <ScanLine size={17} aria-hidden="true" />
            )}
            {target}
          </h3>
          <strong>
            {account ? (
              <AccountName id={row.entityId} directory={directory} />
            ) : (
              auditTargetName(row)
            )}
          </strong>
          <Identifier label="đối tượng" id={row.entityId} />
          <Button
            size="sm"
            icon={<History size={14} />}
            onClick={() => onFilter({ entityType: row.entityType, entityId: row.entityId })}
          >
            {account ? "Xem lịch sử tài khoản" : "Xem lịch sử đối tượng"}
          </Button>
        </section>
      </div>
      {detail.isPending ? (
        <div className={styles.loading} role="status">
          Đang tải nội dung thay đổi…
        </div>
      ) : detail.isError ? (
        <div role="alert">
          {apiErrorMessage(detail.error)}{" "}
          <Button onClick={() => void detail.refetch()}>Thử lại</Button>
        </div>
      ) : (
        <>
          {record?.reason && (
            <section className={styles.reason}>
              <h3>
                <MessageSquareText size={16} />
                Lý do
              </h3>
              <p>{record.reason}</p>
            </section>
          )}
          {context.length > 0 && (
            <section className={styles.section}>
              <h3>Thông tin tại thời điểm thao tác</h3>
              <ContextRows rows={context} />
            </section>
          )}
          {current && (
            <details
              className={styles.current}
              open={!context.length || Boolean(current.explanation)}
            >
              <summary>{current.deleted ? "Câu hỏi đã xóa" : "Câu hỏi hiện tại"}</summary>
              <p>Dữ liệu tra theo ID, có thể khác với lúc ghi nhật ký.</p>
              <ContextRows rows={currentQuestionContext(current)} />
            </details>
          )}
          <Comparison rows={changes(record?.previousValue, record?.newValue, bank)} />
          {related.length > 0 && (
            <section className={styles.section}>
              <h3>Lịch sử liên quan</h3>
              <div className={styles.links}>
                {related.map(({ entityType, entityId, label }) => (
                  <Button
                    key={entityType + entityId}
                    icon={<History size={14} />}
                    title={entityId}
                    size="sm"
                    onClick={() => onFilter({ entityType, entityId })}
                  >
                    {label} · {entityId.slice(0, 8)}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      <div className={styles.reference}>
        <strong>Mã nhật ký</strong>
        <Identifier id={row.id} label="nhật ký" />
      </div>
    </Drawer>
  );
}
