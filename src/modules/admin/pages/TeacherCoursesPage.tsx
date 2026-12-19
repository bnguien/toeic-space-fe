import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, UserRoundSearch } from "lucide-react";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { administrationApi, type TeacherCourse } from "../api/administration.api";
import { courseKeys } from "../api/courses.query-keys";
import { usersApi } from "../api/users.api";
import { userKeys } from "../api/users.query-keys";
import {
  AdminPage,
  Badge,
  Button,
  ButtonLink,
  DataTable,
  DataToolbar,
  Modal,
  Pagination,
  Segmented,
  type Column,
} from "../components/ui";
import { UserCell } from "../components/users/UserBadges";
import { useAdminTable, useLastPage } from "../hooks/useAdminTable";
import { adminError, adminId } from "../utils/administration";
import { errorStatus } from "../utils/apiError";
import { formatDateTime } from "../utils/userManagement";
import styles from "./Administration.module.css";

const statuses = { Draft: "Bản nháp", Published: "Đã xuất bản", Archived: "Đã lưu trữ" };

function TeacherPicker({
  viewerId,
  course,
  close,
  select,
}: {
  viewerId: string;
  course?: TeacherCourse;
  close: () => void;
  select: (id: string) => void;
}) {
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // Undefined means no selection. Null explicitly removes the current assignment.
  const [choice, setChoice] = useState<string | null>();
  const term = useDebouncedValue(search.trim(), 300);
  const ready = term === search.trim();
  const filters = {
    search: term || undefined,
    role: "Teacher",
    status: "Active",
    sort: "Name",
    compact: true,
    page,
    pageSize: 6,
  } as const;
  const teachers = useQuery({
    queryKey: [...userKeys.list(filters), viewerId],
    queryFn: ({ signal }) => usersApi.list(filters, signal),
    enabled: ready,
    retry: false,
  });
  const assign = useMutation({
    mutationFn: administrationApi.assign,
    retry: false,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: courseKeys.all });
      close();
    },
    onError: (error) => {
      if (errorStatus(error) !== 409 && errorStatus(error) !== 404) return;
      void client.invalidateQueries({ queryKey: courseKeys.all });
      void client.invalidateQueries({ queryKey: userKeys.lists() });
      void client.invalidateQueries({ queryKey: ["admin", "teacher-directory"] });
    },
  });
  const selected = teachers.data?.items.find((teacher) => teacher.id === choice);
  const stale = [404, 409].includes(errorStatus(assign.error) ?? 0);
  const busy = assign.isPending || stale;
  const canSubmit =
    !busy &&
    (choice === null
      ? Boolean(course?.teacherId)
      : ready && teachers.isSuccess && selected?.emailVerified && choice !== course?.teacherId);
  useLastPage(
    { page, pages: teachers.data?.totalPages ?? 0, onChange: setPage },
    ready && teachers.isSuccess,
  );
  return (
    <Modal
      open
      title={course ? "Phân công giáo viên" : "Lọc theo giáo viên"}
      description={course && course.code + " · " + course.title}
      busy={assign.isPending}
      onClose={close}
      footer={
        <>
          <Button disabled={assign.isPending} onClick={close}>
            Hủy
          </Button>
          <Button
            variant={choice === null ? "danger" : "primary"}
            disabled={!canSubmit}
            onClick={() => {
              if (!canSubmit || choice === undefined) return;
              if (course) assign.mutate({ course, teacherId: choice });
              else if (choice) select(choice);
            }}
          >
            {assign.isPending
              ? "Đang lưu…"
              : !course
                ? "Áp dụng"
                : choice === null
                  ? "Gỡ phân công"
                  : "Lưu phân công"}
          </Button>
        </>
      }
    >
      <div className={styles.stack}>
        <label className={styles.field}>
          Giáo viên đang hoạt động
          <input
            type="search"
            value={search}
            maxLength={100}
            placeholder="Tìm họ tên hoặc email"
            disabled={busy}
            onChange={(event) => {
              setChoice(undefined);
              assign.reset();
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        {!ready || teachers.isPending ? (
          <p role="status">Đang tìm giáo viên…</p>
        ) : teachers.isError ? (
          <div role="alert">
            {adminError(teachers.error)}{" "}
            <Button onClick={() => void teachers.refetch()}>Thử lại</Button>
          </div>
        ) : (
          <>
            {!teachers.data.items.length && <p>Không có giáo viên phù hợp.</p>}
            <div className={styles.options}>
              {teachers.data.items.map((teacher) => (
                <button
                  type="button"
                  key={teacher.id}
                  aria-pressed={teacher.id === choice}
                  disabled={busy || !teacher.emailVerified || teacher.id === course?.teacherId}
                  onClick={() => {
                    assign.reset();
                    setChoice(teacher.id);
                  }}
                >
                  <UserCell user={teacher} />
                  {!teacher.emailVerified && <Badge>Chưa xác minh</Badge>}
                  {teacher.id === course?.teacherId && <Badge>Hiện tại</Badge>}
                </button>
              ))}
            </div>
            <Pagination
              page={page}
              total={teachers.data.totalCount}
              pages={teachers.data.totalPages}
              pageSize={filters.pageSize}
              onChange={(next) => {
                if (busy || next === page) return;
                setChoice(undefined);
                assign.reset();
                setPage(next);
              }}
            />
          </>
        )}
        {course?.teacherId && (
          <Button
            variant="danger-outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              assign.reset();
              setChoice(null);
            }}
          >
            Gỡ giáo viên hiện tại
          </Button>
        )}
        {choice === null && <strong role="status">Đã chọn gỡ giáo viên hiện tại</strong>}
        {selected && (
          <strong role="status">
            Đã chọn · {selected.fullName} · {selected.email}
          </strong>
        )}
        {assign.isError && (
          <p className={styles.error} role="alert">
            {adminError(assign.error)} {stale && "Đóng cửa sổ và chọn lại khóa học."}
          </p>
        )}
      </div>
    </Modal>
  );
}

export function Component() {
  const table = useAdminTable();
  const teacherId = adminId(table.get("teacher")) ?? undefined;
  const unassigned = !teacherId && table.get("tab") === "unassigned";
  const [picker, setPicker] = useState<TeacherCourse | "filter" | null>(null);
  const filters = { ...table.filters, teacherId, unassigned };
  const query = useQuery({
    queryKey: [...courseKeys.all, "teachers", table.viewerId, filters],
    queryFn: ({ signal }) => administrationApi.courses(filters, signal),
    enabled: table.enabled,
    retry: false,
  });
  const ids = [
    ...new Set(
      [teacherId, ...(query.data?.items.map((x) => x.teacherId) ?? [])].filter((id): id is string =>
        Boolean(id),
      ),
    ),
  ].sort();
  const directory = useQuery({
    queryKey: ["admin", "teacher-directory", table.viewerId, ids],
    queryFn: ({ signal }) => administrationApi.teachers(ids, signal),
    enabled: table.enabled && query.isSuccess && ids.length > 0,
    retry: false,
  });
  const teachers = new Map(directory.data?.map((row) => [row.id, row]));
  const pagination = table.pagination(query.data?.totalCount);
  useLastPage(pagination, query.isSuccess);
  const columns: Column<TeacherCourse>[] = [
    {
      key: "course",
      header: "Khóa học",
      locked: true,
      render: (row) => (
        <div className={styles.metric}>
          <strong>{row.title}</strong>
          <small>{row.code}</small>
        </div>
      ),
    },
    {
      key: "teacher",
      header: "Giáo viên phụ trách",
      locked: true,
      render: ({ teacherId: id }) => {
        if (!id) return <Badge>Chưa phân công</Badge>;
        const teacher = teachers.get(id);
        return (
          <div className={styles.metric}>
            <strong title={id}>
              {teacher?.fullName ?? (directory.isPending ? "Đang tải…" : id.slice(0, 8))}
            </strong>
            {directory.isSuccess && !teacher?.eligible && (
              <Badge tone="rose">Cần phân công lại</Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => (
        <Badge tone={row.status === "Published" ? "green" : "neutral"}>
          {statuses[row.status]}
        </Badge>
      ),
    },
    { key: "date", header: "Cập nhật", render: (row) => formatDateTime(row.updatedAt) },
    {
      key: "edit",
      header: "Thao tác",
      align: "right",
      locked: true,
      render: (row) => (
        <div className={styles.row}>
          {row.status !== "Archived" && (
            <Button size="sm" onClick={() => setPicker(row)}>
              {row.teacherId ? "Thay đổi" : "Phân công"}
            </Button>
          )}
          <ButtonLink
            size="sm"
            to={"/admin/courses/" + (row.status === "Archived" ? "lifecycle/" : "list/") + row.id}
          >
            Chi tiết
          </ButtonLink>
        </div>
      ),
    },
  ];
  return (
    <AdminPage
      theme="amber"
      eyebrow="Giáo viên"
      title="Khóa học phụ trách"
      description="Mỗi khóa học có một giáo viên phụ trách. Phân công này độc lập với lịch dạy của từng lớp."
      actions={
        <ButtonLink to="/admin/courses/list" icon={<BookOpen size={16} />}>
          Quản lý khóa học
        </ButtonLink>
      }
    >
      <DataToolbar
        {...table.toolbar}
        placeholder="Tìm mã hoặc tên khóa học"
        leading={
          <Segmented
            label="Phân công"
            value={teacherId ? "teacher" : unassigned ? "unassigned" : ""}
            options={[
              { value: "", label: "Tất cả" },
              { value: "unassigned", label: "Chưa phân công" },
              ...(teacherId ? [{ value: "teacher", label: "Theo giáo viên" }] : []),
            ]}
            onChange={(value) => {
              if (value !== "teacher") table.update({ teacher: "", tab: value });
            }}
          />
        }
        trailing={
          <Button icon={<UserRoundSearch size={16} />} onClick={() => setPicker("filter")}>
            Chọn giáo viên
          </Button>
        }
      />
      {teacherId && (
        <div className={styles.row}>
          <Badge tone="theme">{teachers.get(teacherId)?.fullName ?? teacherId}</Badge>
          <Button size="sm" onClick={() => table.set("teacher", "")}>
            Xóa bộ lọc
          </Button>
        </div>
      )}
      {directory.isError && (
        <div role="alert">
          Không tải được tên giáo viên.{" "}
          <Button size="sm" onClick={() => void directory.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      <DataTable
        id="teacher-courses"
        label="Phân công khóa học"
        columns={columns}
        rows={query.data?.items}
        getRowId={(row) => row.id}
        loading={query.isPending}
        fetching={query.isFetching}
        error={query.isError ? adminError(query.error) : null}
        onRetry={() => void query.refetch()}
        pagination={pagination}
        emptyTitle="Không tìm thấy khóa học"
      />
      {picker && table.viewerId && (
        <TeacherPicker
          viewerId={table.viewerId}
          course={picker === "filter" ? undefined : picker}
          close={() => setPicker(null)}
          select={(id) => {
            table.update({ teacher: id, tab: "" });
            setPicker(null);
          }}
        />
      )}
    </AdminPage>
  );
}
