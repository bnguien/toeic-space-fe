import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { useCurrentUser } from "@/modules/auth";
import {
  auditApi,
  auditServices,
  type AuditService,
  type AuditSummary,
} from "../api/audit-logs.api";
import { AuditAccountFilter } from "../components/audit/AuditAccountFilter";
import { AuditDetail } from "../components/audit/AuditDetail";
import { auditDetailOptions } from "../hooks/auditDetailOptions";
import styles from "../components/audit/audit.module.css";
import { AdminPage, Button, DataTable, type Column } from "../components/ui";
import { useAuditDirectory, type AuditDirectory } from "../hooks/useAuditNames";
import {
  actionName,
  auditActions,
  auditTime,
  bankAuditActions,
  bankEntityLabels,
  auditTargetName,
  isUserTarget,
} from "../utils/audit";

const pageSize = 20;
const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function AuditAccount({ id, directory }: { id: string; directory: AuditDirectory }) {
  if (directory.pending.has(id))
    return (
      <span className={styles.account} role="status" aria-label="Đang tải tên">
        <span className={styles.loadingName} />
        <span className={styles.loadingName} />
      </span>
    );
  const name = directory.names.get(id);
  if (!name)
    return (
      <span className={styles.account} title={id}>
        Chưa có tên
        <span>ID · {id.slice(0, 8)}</span>
      </span>
    );
  return (
    <Link
      className={styles.account}
      to={`/admin/system/users?user=${encodeURIComponent(id)}`}
      title={`Mở hồ sơ ${name} · ${id}`}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <strong>{name}</strong>
      <span>ID · {id.slice(0, 8)}</span>
    </Link>
  );
}

function errorText(error: unknown) {
  if (isAxiosError(error) && error.response?.status === 403)
    return "Chỉ quản trị viên đăng nhập trực tiếp mới có thể xem nhật ký.";
  return "Không tải được nhật ký. Hãy kiểm tra kết nối với dịch vụ đã chọn.";
}

function dayBoundary(day: string, next: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const date = new Date(day + "T00:00:00");
  if (!Number.isFinite(date.getTime())) return;
  if (next) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

export function AuditLogsPage() {
  const [params, setParams] = useSearchParams();
  const [resetKey, setResetKey] = useState(0);
  const raw = params.get("service") ?? "";
  const service = Object.hasOwn(auditServices, raw) ? (raw as AuditService) : "identity";
  const bank = service === "assessment";
  const page = Math.max(1, Math.min(1000000, Number.parseInt(params.get("page") ?? "", 10) || 1));
  const get = (key: string) => params.get(key) ?? "";
  const from = dayBoundary(get("from"), false);
  const until = dayBoundary(get("to"), true);
  const accountTarget =
    service === "identity" && (!get("entityType") || get("entityType") === "User");
  const invalidActor = Boolean(get("actorId") && !guid.test(get("actorId")));
  const singleBankTarget =
    bank &&
    Object.hasOwn(bankEntityLabels, get("entityType")) &&
    get("entityType") !== "ToeicPracticeSetItem";
  const invalidTarget =
    (accountTarget || singleBankTarget) && Boolean(get("entityId") && !guid.test(get("entityId")));
  const invalidDates = Boolean(
    (get("from") && !from) || (get("to") && !until) || (from && until && from >= until),
  );
  const filter: Record<string, string | number> = { page, pageSize };
  for (const key of ["actorId", "entityType", "entityId", "action", "search"])
    if (get(key)) filter[key] = get(key);
  if (from) filter.from = from;
  if (until) filter.until = until;

  const viewerId = useCurrentUser()?.id;
  const client = useQueryClient();
  const logs = useQuery({
    queryKey: ["admin", "audit-logs", service, viewerId, filter],
    queryFn: ({ signal }) => auditApi.list(service, filter, signal),
    enabled: !invalidDates && !invalidActor && !invalidTarget,
    staleTime: 15_000,
    retry: false,
  });
  const directory = useAuditDirectory(
    (logs.data?.items ?? []).flatMap((row) =>
      isUserTarget(service, row) ? [row.actorId, row.entityId] : [row.actorId],
    ),
    logs.data?.names,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = logs.data?.items.find((item) => item.id === selectedId);
  const select = (row: AuditSummary) => setSelectedId(row.id);
  const preload = (row: AuditSummary) =>
    void client.prefetchQuery(auditDetailOptions(service, row.id, viewerId));
  const total = logs.data?.total ?? 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams({ service });
    new FormData(event.currentTarget).forEach((value, key) => {
      if (typeof value === "string" && value.trim()) next.set(key, value.trim());
    });
    if (accountTarget && next.has("entityId")) next.set("entityType", "User");
    if (next.toString() === params.toString()) setResetKey((key) => key + 1);
    setParams(next);
  }

  const columns: Column<AuditSummary>[] = [
    { key: "time", header: "Thời gian", render: (row) => auditTime(row.occurredAt) },
    {
      key: "actor",
      header: "Người thực hiện",
      render: (row) => <AuditAccount id={row.actorId} directory={directory} />,
    },
    { key: "action", header: "Thao tác", locked: true, render: (row) => actionName(row.action) },
    { key: "service", header: "Dịch vụ", render: () => auditServices[service] },
    {
      key: "id",
      header: "Đối tượng bị tác động",
      render: (row) =>
        isUserTarget(service, row) ? (
          <AuditAccount id={row.entityId} directory={directory} />
        ) : (
          <span className={styles.bankTarget}>
            <strong title={auditTargetName(row)}>{auditTargetName(row)}</strong>
            <small title={row.entityId}>
              {guid.test(row.entityId) ? `ID · ${row.entityId.slice(0, 8)}` : row.entityId}
            </small>
          </span>
        ),
    },
    {
      key: "detail",
      header: "Chi tiết",
      render: (row) => (
        <Button
          size="sm"
          onMouseEnter={() => preload(row)}
          onFocus={() => preload(row)}
          onClick={() => select(row)}
        >
          Xem
        </Button>
      ),
    },
  ];

  return (
    <AdminPage
      eyebrow="Hệ thống"
      title="Nhật ký quản trị"
      description="Xem thao tác của quản trị viên theo từng dịch vụ. Thời gian hiển thị theo múi giờ của bạn."
      actions={
        <Button
          disabled={logs.isFetching || invalidDates || invalidActor || invalidTarget}
          onClick={() => void logs.refetch()}
        >
          Làm mới
        </Button>
      }
    >
      <form key={`${resetKey}-${params}`} className={styles.filters} onSubmit={submit}>
        <label>
          Dịch vụ
          <select
            aria-label="Dịch vụ"
            value={service}
            onChange={(event) => setParams({ service: event.target.value })}
          >
            {Object.entries(auditServices).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tìm kiếm
          <input
            name="search"
            placeholder={bank ? "ID, loại, thao tác…" : "Mã, loại, lý do…"}
            maxLength={100}
            defaultValue={get("search")}
          />
        </label>
        <label>
          Thao tác
          <select name="action" defaultValue={get("action")}>
            <option value="">Tất cả</option>
            {Object.entries(bank ? bankAuditActions : auditActions).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <AuditAccountFilter
          name="actorId"
          label="Người thực hiện"
          defaultId={invalidActor ? "" : get("actorId")}
          defaultName={invalidActor ? undefined : directory.names.get(get("actorId").toLowerCase())}
          loadingName={logs.isPending || directory.pending.has(get("actorId").toLowerCase())}
        />
        {accountTarget ? (
          <AuditAccountFilter
            name="entityId"
            label="Tài khoản bị tác động"
            defaultId={invalidTarget ? "" : get("entityId")}
            defaultName={
              invalidTarget ? undefined : directory.names.get(get("entityId").toLowerCase())
            }
            loadingName={logs.isPending || directory.pending.has(get("entityId").toLowerCase())}
          />
        ) : (
          <>
            <label>
              Loại đối tượng
              {bank ? (
                <select name="entityType" defaultValue={get("entityType")}>
                  <option value="">Tất cả</option>
                  {Object.entries(bankEntityLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <input name="entityType" maxLength={64} defaultValue={get("entityType")} />
              )}
            </label>
            <label>
              {bank ? "ID đối tượng" : "Mã đối tượng"}
              <input name="entityId" maxLength={192} defaultValue={get("entityId")} />
            </label>
          </>
        )}
        <label>
          Từ ngày
          <input type="date" name="from" defaultValue={get("from")} />
        </label>
        <label>
          Đến ngày
          <input type="date" name="to" defaultValue={get("to")} />
        </label>
        <div className={styles.actions}>
          <Button type="submit" variant="primary">
            Áp dụng
          </Button>
          <Button
            onClick={() => {
              setResetKey((key) => key + 1);
              setParams({ service });
            }}
          >
            Xóa lọc
          </Button>
        </div>
      </form>
      {directory.failed && !logs.isError && (
        <div role="alert">
          Không tải được một số tên tài khoản.{" "}
          <Button size="sm" onClick={directory.retry}>
            Thử lại
          </Button>
        </div>
      )}
      {invalidActor || invalidTarget || invalidDates ? (
        <p role="alert">
          {invalidActor || invalidTarget
            ? "ID người thực hiện hoặc đối tượng không hợp lệ. Hãy kiểm tra lại hoặc xóa lọc."
            : "Kiểm tra lại khoảng ngày."}
        </p>
      ) : (
        <DataTable
          id="admin-audit-logs"
          label="Nhật ký quản trị"
          columns={columns}
          rows={logs.data?.items}
          getRowId={(row) => row.id}
          activeRowId={selected?.id}
          loading={logs.isPending}
          fetching={logs.isFetching}
          error={logs.isError ? errorText(logs.error) : null}
          onRetry={() => void logs.refetch()}
          onRowClick={select}
          emptyTitle="Không có nhật ký phù hợp"
          pagination={{
            page,
            total,
            pages: Math.ceil(total / pageSize),
            pageSize,
            onChange: (value) => {
              const next = new URLSearchParams(params);
              next.set("page", String(value));
              setParams(next);
            },
          }}
        />
      )}
      {selected && !logs.isError && (
        <AuditDetail
          service={service}
          row={selected}
          directory={directory}
          viewerId={viewerId}
          onFilter={(criteria) => {
            setSelectedId(null);
            setParams({ service, ...criteria });
          }}
          close={() => setSelectedId(null)}
        />
      )}
    </AdminPage>
  );
}
