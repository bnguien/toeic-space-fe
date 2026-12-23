import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Settings2, X } from "lucide-react";
import { administrationApi, type TeacherApplication } from "../api/administration.api";
import { userKeys } from "../api/users.query-keys";
import {
  AdminPage,
  Badge,
  Button,
  ButtonLink,
  DataTable,
  DataToolbar,
  Drawer,
  Segmented,
  type Column,
} from "../components/ui";
import { UserCell } from "../components/users/UserBadges";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import { adminError } from "../utils/administration";
import { errorStatus } from "../utils/apiError";
import { formatDateTime } from "../utils/userManagement";
import styles from "./Administration.module.css";

const labels = { Pending: "Chờ duyệt", Approved: "Đã duyệt", Rejected: "Từ chối" };

function Review({ row, close }: { row: TeacherApplication; close: () => void }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [decision, setDecision] = useState<boolean | null>(null);
  const pending = row.status === "Pending";
  const review = useMutation({
    mutationFn: administrationApi.review,
    retry: false,
    onSuccess: async (_, { approve }) => {
      await Promise.all(
        [
          ["admin", "teacher-applications"],
          ...(approve
            ? [userKeys.all, ["classes", "teachers"], ["admin", "teacher-directory"]]
            : []),
          ["admin", "audit-logs", "identity"],
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
      close();
    },
    onError: () => void client.invalidateQueries({ queryKey: ["admin", "teacher-applications"] }),
  });
  const stale = [404, 409].includes(errorStatus(review.error) ?? 0);
  const disabled = review.isPending || stale;
  return (
    <Drawer
      open
      title={row.fullName}
      subtitle={row.email}
      meta={<Badge tone="theme">{labels[row.status]}</Badge>}
      onClose={() => !review.isPending && close()}
      footer={
        pending && (
          <>
            <Button disabled={review.isPending} onClick={close}>
              Đóng
            </Button>
            <Button
              variant={decision === false ? "danger" : "primary"}
              disabled={disabled || decision === null || (!decision && !note.trim())}
              onClick={() => {
                if (decision !== null && !disabled)
                  review.mutate({ id: row.id, approve: decision, note: note.trim() });
              }}
            >
              {review.isPending
                ? "Đang lưu…"
                : decision === false
                  ? "Xác nhận từ chối"
                  : "Xác nhận duyệt"}
            </Button>
          </>
        )
      }
    >
      <div className={styles.stack}>
        <div className={styles.between}>
          <small>Gửi lúc {formatDateTime(row.submittedAt)}</small>
          <ButtonLink size="sm" to={"/admin/system/users?user=" + row.userId}>
            Xem tài khoản
          </ButtonLink>
        </div>
        <strong>Kinh nghiệm và nguyện vọng</strong>
        <p className={styles.quote}>{row.statement}</p>
        {pending ? (
          <>
            {!row.eligible && (
              <p role="alert">Tài khoản không còn là học viên hoạt động đã xác minh.</p>
            )}
            <div className={styles.row}>
              <Button
                icon={<Check size={16} />}
                disabled={!row.eligible || disabled}
                aria-pressed={decision === true}
                variant={decision ? "primary" : "default"}
                onClick={() => setDecision(true)}
              >
                Duyệt hồ sơ
              </Button>
              <Button
                icon={<X size={16} />}
                disabled={disabled}
                aria-pressed={decision === false}
                variant={decision === false ? "danger" : "default"}
                onClick={() => setDecision(false)}
              >
                Từ chối
              </Button>
            </div>
            {decision === true && (
              <p>
                Người nộp sẽ chuyển từ Học viên sang Giáo viên và cần đăng nhập lại để dùng quyền
                mới.
              </p>
            )}
            <label className={styles.field}>
              {decision === false ? "Lý do từ chối (bắt buộc)" : "Phản hồi cho người nộp"}
              <textarea
                rows={4}
                maxLength={500}
                value={note}
                disabled={disabled}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            {review.isError && (
              <p className={styles.error} role="alert">
                {adminError(review.error)}
                {stale && " Đóng hồ sơ để xem danh sách cập nhật."}
              </p>
            )}
          </>
        ) : (
          <>
            <strong>Phản hồi · {formatDateTime(row.reviewedAt ?? null)}</strong>
            <p className={styles.quote}>{row.reviewNote || "Không có phản hồi."}</p>
          </>
        )}
      </div>
    </Drawer>
  );
}

export function Component() {
  const table = useAdminTable();
  const tab = table.get("tab");
  const status = tab === "Approved" || tab === "Rejected" ? tab : "Pending";
  const filters = { ...table.filters, status };
  const [selected, setSelected] = useState<TeacherApplication | null>(null);
  const query = useQuery({
    queryKey: ["admin", "teacher-applications", table.viewerId, filters],
    queryFn: ({ signal }) => administrationApi.applications(filters, signal),
    enabled: table.enabled,
    retry: false,
    staleTime: 15_000,
  });
  const pagination = table.pagination(query.data?.totalCount);
  useLastPage(pagination, query.isSuccess);
  const columns: Column<TeacherApplication>[] = [
    {
      key: "name",
      header: "Người đăng ký",
      locked: true,
      render: (row) => <UserCell user={{ ...row, avatarUrl: null, role: "User" }} />,
    },
    {
      key: "statement",
      header: "Kinh nghiệm và nguyện vọng",
      render: (row) => <span className={styles.excerpt}>{row.statement}</span>,
    },
    { key: "date", header: "Thời gian gửi", render: (row) => formatDateTime(row.submittedAt) },
    {
      key: "review",
      header: "Hồ sơ",
      align: "right",
      locked: true,
      render: (row) => (
        <Button
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            setSelected(row);
          }}
        >
          {row.status === "Pending" ? "Xét duyệt" : "Xem chi tiết"}
        </Button>
      ),
    },
  ];
  return (
    <AdminPage
      theme="amber"
      eyebrow="Giáo viên"
      title="Đăng ký và phê duyệt"
      description="Học viên gửi đơn tại Hồ sơ cá nhân. Xem kinh nghiệm và quyết định cấp vai trò giáo viên."
      actions={
        <ButtonLink icon={<Settings2 size={16} />} to="/admin/system/config">
          Cài đặt nhận đơn
        </ButtonLink>
      }
    >
      <DataToolbar
        {...table.toolbar}
        placeholder="Tìm họ tên hoặc email"
        leading={
          <Segmented
            label="Trạng thái hồ sơ"
            value={status}
            options={Object.entries(labels).map(([value, label]) => ({ value, label }))}
            onChange={(value) => table.set("tab", value)}
          />
        }
      />
      <DataTable
        id="teacher-applications"
        label="Đơn đăng ký"
        columns={columns}
        rows={query.data?.items}
        getRowId={(row) => row.id}
        onRowClick={setSelected}
        loading={query.isPending}
        fetching={query.isFetching}
        error={query.isError ? adminError(query.error) : null}
        onRetry={() => void query.refetch()}
        pagination={pagination}
        emptyTitle="Không có đơn trong mục này"
      />
      {selected && <Review row={selected} close={() => setSelected(null)} />}
    </AdminPage>
  );
}
