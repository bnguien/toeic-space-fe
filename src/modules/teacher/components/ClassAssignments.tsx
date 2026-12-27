import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  Eye,
  EyeOff,
  MessageSquareText,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { Badge, Button, ConfirmDialog, DataTable, type Column } from "@/modules/admin";
import {
  AssignmentFeedbackDialog,
  AssignmentForm,
  assignmentErrorMessage,
  assignmentKindLabels,
  formatDueAt,
  useClassAssignmentActions,
  useClassAssignments,
  type ClassAssignment,
} from "@/modules/assignments";
import { Menu, toast, type MenuItem } from "@/shared/components/ui";
import { useFullGradebook } from "../hooks/useGradebook";
import type { GradebookDto, GradebookRow } from "../types/gradebook.types";
import {
  cellStatusLabel,
  cellStatusTone,
  formatCellDetail,
  formatDateTime,
  formatPercent,
  gradebookErrorMessage,
} from "../utils/gradebook.utils";
import { FileSubmissionManager } from "./FileSubmissionManager";
import styles from "./ClassAssignments.module.css";

const dueTime = (item: ClassAssignment) =>
  item.dueAt ? Date.parse(item.dueAt) : Number.POSITIVE_INFINITY;

/** Who has done a test or practice set, with their result and private feedback. */
function AssignmentProgress({
  classId,
  assignment,
  gradebook,
  loading,
  error,
  onRetry,
  onClose,
}: {
  classId: string;
  assignment: ClassAssignment;
  gradebook?: GradebookDto;
  loading: boolean;
  error?: string;
  onRetry: () => void;
  onClose: () => void;
}) {
  const [feedback, setFeedback] = useState<GradebookRow | null>(null);
  const cellOf = (row: GradebookRow) =>
    row.cells.find((cell) => cell.assignmentId === assignment.id);
  // Students who still owe the work come first.
  const owes = (row: GradebookRow) =>
    ["NotStarted", "Overdue"].includes(cellOf(row)?.status ?? "NotStarted");
  const rows = gradebook
    ? [...gradebook.rows].sort(
        (a, b) => Number(owes(b)) - Number(owes(a)) || a.name.localeCompare(b.name, "vi"),
      )
    : undefined;
  const columns: Column<GradebookRow>[] = [
    {
      key: "name",
      header: "Học viên",
      locked: true,
      render: (row) => (
        <span className={styles.main}>
          <strong>{row.name}</strong>
          <small>{row.email}</small>
        </span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      nowrap: true,
      render: (row) => {
        const status = cellOf(row)?.status ?? "NotStarted";
        return <Badge tone={cellStatusTone(status)}>{cellStatusLabel(status)}</Badge>;
      },
    },
    {
      key: "score",
      header: "Kết quả",
      align: "right",
      nowrap: true,
      render: (row) => {
        const cell = cellOf(row);
        if (!cell) return "—";
        const detail = formatCellDetail(cell);
        return cell.scorePercent === null
          ? "—"
          : `${formatPercent(cell.scorePercent)}${detail ? ` · ${detail}` : ""}`;
      },
    },
    {
      key: "attempts",
      header: "Số lượt",
      align: "right",
      render: (row) => cellOf(row)?.attemptCount ?? 0,
    },
    {
      key: "submitted",
      header: "Nộp lúc",
      nowrap: true,
      render: (row) => {
        const at = cellOf(row)?.submittedAt;
        return at ? formatDateTime(at) : "—";
      },
    },
    {
      key: "feedback",
      header: "Nhận xét",
      locked: true,
      align: "right",
      render: (row) => (
        <Button
          size="sm"
          icon={<MessageSquareText size={14} />}
          aria-label={`Nhận xét cho ${row.name}`}
          onClick={() => setFeedback(row)}
        >
          Nhận xét
        </Button>
      ),
    },
  ];

  return (
    <section className={styles.panel} aria-label={`Tiến độ ${assignment.title}`}>
      <div className={styles.headingMain}>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={onClose}>
          Về danh sách bài tập
        </Button>
        <div className={styles.heading}>
          <div>
            <h2>{assignment.title}</h2>
            <p>
              {assignmentKindLabels[assignment.kind]} · {assignment.questionCount} câu ·{" "}
              {formatDueAt(assignment.dueAt)}
            </p>
          </div>
        </div>
      </div>
      <DataTable
        id="class-assignment-progress"
        label={`Tiến độ làm bài ${assignment.title}`}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={onRetry}
        getRowId={(row) => row.studentId}
        emptyTitle="Lớp chưa có học viên"
      />
      {feedback && (
        <AssignmentFeedbackDialog
          scope="staff"
          classId={classId}
          assignmentId={assignment.id}
          assignmentTitle={assignment.title}
          studentId={feedback.studentId}
          studentName={feedback.name}
          onClose={() => setFeedback(null)}
        />
      )}
    </section>
  );
}

/**
 * Assignments of one class for its teacher or an administrator. The open assignment and student
 * live in the URL (`assignment`, `student`), so posts, notifications and the gradebook can link here.
 */
export function ClassAssignments({ classId, canManage }: { classId: string; canManage: boolean }) {
  const [params, setParams] = useSearchParams();
  const assignmentId = params.get("assignment");
  const studentId = params.get("student");
  const open = (id: string | null) => {
    const next = new URLSearchParams(params);
    next.delete("student");
    if (id) next.set("assignment", id);
    else next.delete("assignment");
    setParams(next);
  };

  const [now] = useState(() => Date.now());
  const assignments = useClassAssignments(classId);
  const gradebook = useFullGradebook(classId);
  const actions = useClassAssignmentActions(classId);
  const [editing, setEditing] = useState<ClassAssignment | "new" | null>(null);
  const [removing, setRemoving] = useState<ClassAssignment | null>(null);
  const current = assignments.data?.find((item) => item.id === assignmentId);
  const gradebookError = gradebook.isError
    ? gradebookErrorMessage(gradebook.error).detail
    : undefined;

  const form = editing && (
    <AssignmentForm
      key={editing === "new" ? "new" : editing.id}
      classId={classId}
      assignment={editing === "new" ? undefined : editing}
      onClose={() => setEditing(null)}
      onSaved={(status) => {
        toast.success(
          editing === "new" && status === "Published" ? "Đã giao bài tập." : "Đã lưu bài tập.",
        );
        setEditing(null);
      }}
    />
  );

  if (assignmentId && assignments.isPending)
    return (
      <p className={styles.state} role="status">
        Đang mở bài tập…
      </p>
    );
  if (assignmentId && assignments.isSuccess && !current)
    return (
      <div className={styles.state} role="alert">
        <p>Bài tập không còn tồn tại trong lớp này.</p>
        <Button size="sm" onClick={() => open(null)}>
          Về danh sách bài tập
        </Button>
      </div>
    );
  if (current)
    return current.kind === "FileAssignment" ? (
      <FileSubmissionManager
        key={`${current.id}:${studentId ?? ""}`}
        classId={classId}
        assignment={current}
        gradebook={gradebook.data}
        initialStudentId={studentId}
        onClose={() => open(null)}
      />
    ) : (
      <AssignmentProgress
        key={current.id}
        classId={classId}
        assignment={current}
        gradebook={gradebook.data}
        loading={gradebook.isPending}
        error={gradebookError}
        onRetry={() => void gradebook.refetch()}
        onClose={() => open(null)}
      />
    );

  const toggle = (item: ClassAssignment) => {
    const status = item.status === "Published" ? "Draft" : "Published";
    actions.setStatus.mutate(
      { id: item.id, status },
      {
        onSuccess: () =>
          toast.success(
            status === "Published" ? "Đã xuất bản bài tập." : "Đã chuyển bài tập về bản nháp.",
          ),
        onError: (cause) => toast.error(assignmentErrorMessage(cause)),
      },
    );
  };
  const menu = (item: ClassAssignment): MenuItem[] => [
    {
      label: item.kind === "FileAssignment" ? "Chấm bài" : "Xem tiến độ",
      icon: item.kind === "FileAssignment" ? <ClipboardCheck size={15} /> : <Users size={15} />,
      onSelect: () => open(item.id),
    },
    ...(canManage
      ? ([
          { label: "Chỉnh sửa", icon: <Pencil size={15} />, onSelect: () => setEditing(item) },
          item.status === "Published"
            ? {
                label: "Chuyển về bản nháp",
                icon: <EyeOff size={15} />,
                onSelect: () => toggle(item),
              }
            : { label: "Xuất bản", icon: <Eye size={15} />, onSelect: () => toggle(item) },
          {
            label: "Xóa",
            icon: <Trash2 size={15} />,
            tone: "danger",
            onSelect: () => {
              actions.remove.reset();
              setRemoving(item);
            },
          },
        ] satisfies MenuItem[])
      : []),
  ];

  const progress = (id: string) => gradebook.data?.assignments.find((item) => item.id === id);
  const students = gradebook.data?.summary.studentCount;
  const columns: Column<ClassAssignment>[] = [
    {
      key: "title",
      header: "Bài tập",
      locked: true,
      render: (item) => (
        <span className={styles.main}>
          <strong>{item.title}</strong>
          <small>
            {assignmentKindLabels[item.kind]}
            {item.kind !== "FileAssignment" &&
              ` · ${item.questionCount} câu · ${item.durationMinutes} phút`}
          </small>
        </span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      nowrap: true,
      render: (item) => {
        if (item.status === "Draft") return <Badge>Bản nháp</Badge>;
        if (item.closeAt && Date.parse(item.closeAt) <= now)
          return <Badge tone="pearl">Đã đóng</Badge>;
        if (Date.parse(item.availableFrom) > now) return <Badge tone="blue">Chưa mở</Badge>;
        return <Badge tone="green">Đã xuất bản</Badge>;
      },
    },
    {
      key: "opens",
      header: "Mở lúc",
      nowrap: true,
      defaultHidden: true,
      render: (item) => formatDateTime(item.availableFrom),
    },
    {
      key: "due",
      header: "Hạn nộp",
      nowrap: true,
      render: (item) =>
        item.dueAt ? (
          <span className={dueTime(item) < now ? styles.late : undefined}>
            {formatDateTime(item.dueAt)}
          </span>
        ) : (
          "Không có hạn"
        ),
    },
    {
      key: "done",
      header: "Đã nộp",
      align: "right",
      nowrap: true,
      render: (item) =>
        item.status === "Published" && students !== undefined
          ? `${progress(item.id)?.completedCount ?? 0}/${students}`
          : "—",
    },
    {
      key: "average",
      header: "Điểm TB",
      align: "right",
      nowrap: true,
      render: (item) => formatPercent(progress(item.id)?.averagePercent),
    },
    {
      key: "actions",
      header: "Thao tác",
      locked: true,
      align: "right",
      render: (item) => (
        <span
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Menu
            portal
            label={`Thao tác ${item.title}`}
            items={menu(item)}
            icon={<MoreVertical size={16} />}
          />
        </span>
      ),
    },
  ];

  return (
    <section className={styles.panel} aria-label="Bài tập của lớp">
      <div className={styles.heading}>
        <h2>Bài tập</h2>
        {canManage && (
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => setEditing("new")}>
            Giao bài tập
          </Button>
        )}
      </div>
      <DataTable
        id="class-assignments"
        label="Bài tập của lớp"
        columns={columns}
        rows={assignments.data && [...assignments.data].sort((a, b) => dueTime(a) - dueTime(b))}
        loading={assignments.isPending}
        fetching={assignments.isFetching}
        error={assignments.isError ? assignmentErrorMessage(assignments.error) : undefined}
        onRetry={() => void assignments.refetch()}
        getRowId={(item) => item.id}
        onRowClick={(item) => open(item.id)}
        emptyTitle="Lớp chưa có bài tập"
        emptyDescription={
          canManage ? "Giao đề thi, bộ luyện tập hoặc bài nộp bằng tệp cho lớp." : undefined
        }
      />
      {form}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Xóa bài tập?"
        description={removing?.title}
        confirmLabel="Xóa"
        tone="danger"
        pending={actions.remove.isPending}
        error={actions.remove.isError ? assignmentErrorMessage(actions.remove.error) : undefined}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          actions.remove.mutate(removing.id, {
            onSuccess: () => {
              setRemoving(null);
              toast.success("Đã xóa bài tập.");
            },
          })
        }
      />
    </section>
  );
}
