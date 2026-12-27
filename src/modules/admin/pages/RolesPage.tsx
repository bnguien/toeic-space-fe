import { useQuery } from "@tanstack/react-query";
import { Check, History, Minus } from "lucide-react";
import { usersApi } from "../api/users.api";
import { userKeys } from "../api/users.query-keys";
import {
  AdminPage,
  Button,
  ButtonLink,
  Card,
  DataTable,
  DataToolbar,
  Segmented,
  type Column,
} from "../components/ui";
import { RoleBadge, StatusBadge, UserCell } from "../components/users/UserBadges";
import { UserDetailDrawer } from "../components/users/UserDetailDrawer";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import type { ManagedUser, UserListFilters } from "../types/user-management.types";
import { adminError } from "../utils/administration";
import { ROLE_LABELS } from "../utils/userManagement";
import styles from "./Administration.module.css";

const roles = ["Admin", "Teacher", "User"] as const;
// These are the role gates of the corresponding API policies. Ownership and account status still apply.
const permissions = [
  ["Quản lý tài khoản và xét duyệt", ["Admin"]],
  ["Phân công khóa học", ["Admin"]],
  ["Quản lý ngân hàng đề", ["Admin", "Teacher"]],
  ["Làm bài luyện tập cá nhân", ["User"]],
  ["Đăng ký làm giáo viên", ["User"]],
  ["Cấu hình hệ thống và nhật ký", ["Admin"]],
] as const;

export function Component() {
  const table = useAdminTable();
  const role = roles.find((value) => value === table.get("role"));
  const filters: UserListFilters = { ...table.filters, role, sort: "Name", compact: true };
  const query = useQuery({
    queryKey: [...userKeys.list(filters), table.viewerId],
    queryFn: ({ signal }) => usersApi.list(filters, signal),
    enabled: table.enabled,
    retry: false,
  });
  const pagination = table.pagination(query.data?.totalCount);
  useLastPage(pagination, query.isSuccess);
  const columns: Column<ManagedUser>[] = [
    { key: "user", header: "Tài khoản", locked: true, render: (row) => <UserCell user={row} /> },
    {
      key: "role",
      header: "Vai trò",
      locked: true,
      render: (row) => <RoleBadge role={row.role} />,
    },
    { key: "status", header: "Trạng thái", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "action",
      header: "Phân quyền",
      align: "right",
      render: (row) =>
        row.id === table.viewerId ? (
          <small>Tài khoản của bạn</small>
        ) : (
          <Button
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              table.set("user", row.id);
            }}
          >
            Quản lý vai trò
          </Button>
        ),
    },
  ];
  return (
    <AdminPage
      eyebrow="Hệ thống"
      title="Vai trò và quyền hạn"
      description="Mỗi tài khoản có một vai trò. Chọn tài khoản để đổi vai trò và thu hồi phiên làm mới."
      actions={
        <ButtonLink
          icon={<History size={16} />}
          to="/admin/system/audit-log?service=identity&action=ChangeRole"
        >
          Lịch sử đổi vai trò
        </ButtonLink>
      }
    >
      <Card
        title="Quyền theo vai trò"
        description="Quyền do từng dịch vụ quy định. Các thao tác còn phụ thuộc trạng thái và phạm vi dữ liệu."
      >
        <div className={styles.scroll}>
          <table className={styles.matrix} aria-label="Quyền theo vai trò">
            <thead>
              <tr>
                <th scope="col">Chức năng</th>
                {roles.map((key) => (
                  <th key={key} scope="col">
                    {ROLE_LABELS[key]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map(([label, allowed]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {roles.map((key) => (
                    <td key={key} data-active={key === role}>
                      {allowed.some((item) => item === key) ? (
                        <Check size={18} aria-label="Được phép" role="img" />
                      ) : (
                        <Minus size={16} aria-label="Không có quyền" role="img" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <DataToolbar
        {...table.toolbar}
        placeholder="Tìm tên, email hoặc số điện thoại"
        leading={
          <Segmented
            label="Lọc vai trò"
            value={role ?? ""}
            options={[
              { value: "", label: "Tất cả" },
              ...roles.map((value) => ({ value, label: ROLE_LABELS[value] })),
            ]}
            onChange={(value) => table.set("role", value)}
          />
        }
      />
      <DataTable
        id="roles"
        label="Quản lý vai trò"
        columns={columns}
        rows={query.data?.items}
        getRowId={(row) => row.id}
        onRowClick={(row) => table.set("user", row.id)}
        loading={query.isPending}
        fetching={query.isFetching}
        error={query.isError ? adminError(query.error) : null}
        onRetry={() => void query.refetch()}
        pagination={pagination}
        emptyTitle="Không tìm thấy tài khoản"
      />
      <UserDetailDrawer userId={table.get("user") || null} onClose={() => table.set("user", "")} />
    </AdminPage>
  );
}
