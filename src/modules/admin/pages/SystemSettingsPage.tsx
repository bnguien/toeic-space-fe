import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, History, Mail, Save } from "lucide-react";
import { useCurrentUser } from "@/modules/auth";
import { administrationApi, type SystemSettings } from "../api/administration.api";
import { AdminPage, Badge, Button, ButtonLink, Card, EmptyState } from "../components/ui";
import { adminError } from "../utils/administration";
import { errorStatus } from "../utils/apiError";
import { formatDateTime } from "../utils/userManagement";
import styles from "./Administration.module.css";

export function Component() {
  const user = useCurrentUser();
  const client = useQueryClient();
  const key = ["admin", "system-settings", user?.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => administrationApi.settings(signal),
    enabled: user?.role === "Admin",
    retry: false,
  });
  const [draft, setDraft] = useState<SystemSettings | null>(null);
  const save = useMutation({
    mutationFn: administrationApi.saveSettings,
    retry: false,
    onMutate: () => client.cancelQueries({ queryKey: key }),
    onSuccess: (data) => {
      client.setQueryData(key, data);
      setDraft(null);
      void client.invalidateQueries({ queryKey: ["admin", "audit-logs", "identity"] });
      void client.invalidateQueries({ queryKey: ["teacher-application"] });
    },
  });
  const values = draft ?? query.data;
  const dirty =
    values &&
    query.data &&
    (values.allowEmailRegistration !== query.data.allowEmailRegistration ||
      values.allowTeacherApplications !== query.data.allowTeacherApplications ||
      values.teacherInstructions.trim() !== query.data.teacherInstructions);
  const stale =
    errorStatus(save.error) === 409 ||
    Boolean(draft && query.data && draft.version !== query.data.version);
  const locked = save.isPending || query.isFetching || stale;
  const refresh = async () => {
    const result = await query.refetch();
    if (result.isSuccess) {
      save.reset();
      setDraft(null);
    }
  };
  return (
    <AdminPage
      eyebrow="Hệ thống"
      title="Cấu hình hệ thống"
      description="Thay đổi có hiệu lực trên toàn hệ thống sau khi lưu."
      actions={
        <ButtonLink
          to="/admin/system/audit-log?service=identity&entityType=SystemSettings"
          icon={<History size={16} />}
        >
          Lịch sử cấu hình
        </ButtonLink>
      }
    >
      {!values ? (
        <EmptyState
          framed
          title={query.isError ? adminError(query.error) : "Đang tải cấu hình…"}
          action={query.isError && <Button onClick={refresh}>Thử lại</Button>}
        />
      ) : (
        <Card
          title="Đăng ký và tiếp nhận hồ sơ"
          action={<Badge tone="theme">Phiên bản {values.version}</Badge>}
        >
          <div className={styles.stack}>
            {(
              [
                [
                  "allowEmailRegistration",
                  Mail,
                  "Đăng ký tài khoản bằng email",
                  "Khi tắt, tài khoản hiện có vẫn đăng nhập được. Admin vẫn có thể tạo tài khoản.",
                ],
                [
                  "allowTeacherApplications",
                  GraduationCap,
                  "Nhận đơn đăng ký giáo viên",
                  "Khi tắt, học viên không thể gửi đơn mới. Các đơn đang chờ vẫn được xét duyệt.",
                ],
              ] as const
            ).map(([field, Icon, label, hint]) => (
              <label key={field} className={styles.setting}>
                <span className={styles.symbol}>
                  <Icon size={21} />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={values[field]}
                  disabled={locked}
                  onChange={(event) => setDraft({ ...values, [field]: event.target.checked })}
                />
              </label>
            ))}
            <label className={styles.field}>
              Hướng dẫn hiển thị trên đơn đăng ký giáo viên
              <textarea
                rows={4}
                maxLength={500}
                value={values.teacherInstructions}
                placeholder="Ví dụ: Giới thiệu kinh nghiệm giảng dạy và chứng chỉ TOEIC."
                disabled={locked}
                onChange={(event) =>
                  setDraft({ ...values, teacherInstructions: event.target.value })
                }
              />
              <small>{values.teacherInstructions.length}/500 ký tự</small>
            </label>
            {(save.isError || stale) && (
              <p role="alert" className={styles.error}>
                {stale
                  ? "Cấu hình đã thay đổi. Tải lại phiên bản mới trước khi chỉnh sửa tiếp."
                  : adminError(save.error)}
              </p>
            )}
            {query.isError && <p role="alert">{adminError(query.error)}</p>}
            <div className={styles.between}>
              <small role="status">
                {dirty
                  ? "Có thay đổi chưa lưu"
                  : save.isSuccess
                    ? "Đã lưu cấu hình"
                    : values.updatedAt
                      ? "Cập nhật " + formatDateTime(values.updatedAt)
                      : "Cấu hình mặc định"}
              </small>
              <div className={styles.row}>
                <Button disabled={save.isPending || query.isFetching} onClick={refresh}>
                  {dirty ? "Bỏ thay đổi và tải lại" : "Tải lại"}
                </Button>
                <Button
                  variant="primary"
                  icon={<Save size={16} />}
                  disabled={!dirty || locked || query.isError}
                  onClick={() => save.mutate(values)}
                >
                  {save.isPending ? "Đang lưu…" : "Lưu thay đổi"}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}
    </AdminPage>
  );
}
