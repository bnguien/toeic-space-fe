/**
 * Lớp học: grid of class tiles (name, students, this week's assignments, next session, actions)
 * → a class with two tables, Bài tập and Danh sách học sinh, filtered by the period picked in the right
 * column (this week by default). Clicking a row opens a left column: who has not done / has done the work.
 * Danh sách học sinh also holds the attendance and detail of a session (view=attendance).
 * URL: ?class=<id>&view=room|attendance|posts|assignments|students|materials&session=<id>&assignment=<id>&student=<id>.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  ClipboardList,
  Eye,
  EyeOff,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { env } from "@/config/env";
import { ConfirmDialog, classErrorMessage, sessionsApi } from "@/modules/admin";
import {
  AssignmentForm,
  assignmentErrorMessage,
  formatDueAt,
  useClassAssignmentActions,
  useClassAssignments,
  type ClassAssignment,
} from "@/modules/assignments";
import { useCurrentUser } from "@/modules/auth";
import { ClassroomMaterials, ClassroomPosts } from "@/modules/classroom";
import { SpaceGrid, spaceStyles as styles } from "@/shared/components/Space";
import { Menu, type MenuItem } from "@/shared/components/ui";
import { toast } from "@/shared/components/ui/Toast/toast-store";
import { attendanceApi } from "../api/attendance.api";
import { teacherClassesApi } from "../api/teacher-classes.api";
import { ClassCards } from "../components/space/ClassCards";
import { ClassLearningRoom } from "../components/ClassLearningRoom";
import { FileSubmissionManager } from "../components/FileSubmissionManager";
import { ClassInfoForm } from "../components/space/ClassInfoForm";
import { AssignmentTable, StudentTable } from "../components/space/ClassTables";
import { SessionBox } from "../components/space/SessionBox";
import { SessionTab } from "../components/space/SessionTab";
import { Stat, StatsPanel } from "../components/space/StatsPanel";
import { StudentBoard } from "../components/space/StudentBoard";
import { useSessionActions } from "../components/space/useSessionActions";
import { TeacherSessionDetail } from "../components/TeacherSessionDetail";
import { useClassAttendanceSessions } from "../hooks/useClassAttendanceSessions";
import { useFullGradebook } from "../hooks/useGradebook";
import { useTeacherClassDetail } from "../hooks/useTeacherClasses";
import {
  inPeriod,
  periodRange,
  spaceKeys,
  useClassSummaries,
  useMonthSessions,
  useRefreshSpace,
  useWeekWork,
} from "../hooks/useTeacherSpace";
import type { StatsPeriod, TeacherClassSummary } from "../types/teacher-space.types";

export function TeacherClassesPage() {
  const [params, setParams] = useSearchParams();
  const classId = params.get("class");
  const requestedView = params.get("view");
  const view =
    requestedView === "students" ||
    requestedView === "materials" ||
    requestedView === "room" ||
    requestedView === "attendance" ||
    (requestedView === "posts" && env.classroomPosts)
      ? requestedView
      : "assignments";
  const assignmentId = params.get("assignment");
  const studentId = params.get("student");
  const update = (next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next))
      if (value) merged.set(key, value);
      else merged.delete(key);
    setParams(merged, { replace: true });
  };

  const user = useCurrentUser();
  /** Switch tab: what was open in the previous one is closed. */
  const openView = (next: string) =>
    update({ view: next, session: null, assignment: null, student: null });
  const refreshSpace = useRefreshSpace();
  const [period, setPeriod] = useState<StatsPeriod>("week");
  const summaries = useClassSummaries();
  const classList = useMemo(() => summaries.data ?? [], [summaries.data]);
  const current = classList.find((item) => item.classId === classId);
  const weekWork = useWeekWork(classList.map((item) => item.classId));
  const sessions = useMonthSessions(new Date(), null);
  const assignments = useClassAssignments(classId ?? "");
  const gradebook = useFullGradebook(classId);
  const detail = useTeacherClassDetail(view === "room" ? classId : null);
  const actions = useClassAssignmentActions(classId ?? "", refreshSpace);
  const canManage = current?.status === "Draft" || current?.status === "Active";

  const sessionActions = useSessionActions({ canManage: () => current?.status === "Active" });
  const addSession = () => {
    if (!classId) return;
    // Rooms this class already uses, next to its default room.
    const rooms = new Map(
      (sessions.data ?? []).flatMap((item) =>
        item.classId === classId && item.roomId
          ? [[item.roomId, item.roomName ?? "Phòng học"] as const]
          : [],
      ),
    );
    sessionActions.startCreate({
      classId,
      defaultRoomId: detail.data?.class.defaultRoomId ?? null,
      roomChoices: [...rooms].map(([id, name]) => ({ id, name })),
    });
  };

  // ── Điểm danh & chi tiết ──
  const requestedSession = view === "attendance" ? params.get("session") : null;
  const classSessions = useClassAttendanceSessions(view === "attendance" ? classId : null);
  const listed = classSessions.sessions.find((item) => item.id === requestedSession);
  // A session picked in the calendar may lie outside the listed months.
  const fetched = useQuery({
    queryKey: ["teacher", "session", requestedSession],
    queryFn: ({ signal }) => sessionsApi.get(requestedSession!, signal),
    enabled: Boolean(requestedSession) && !listed && !classSessions.query.isPending,
    retry: false,
  });
  const extra = !listed && fetched.data?.classId === classId ? fetched.data : undefined;
  const openSession =
    listed ??
    extra ??
    (requestedSession && (classSessions.query.isPending || fetched.isLoading)
      ? undefined
      : classSessions.initial);
  const roster = useQuery({
    queryKey: spaceKeys.roster(openSession?.id ?? ""),
    queryFn: ({ signal }) => attendanceApi.roster(openSession!.id, undefined, signal),
    enabled: view === "attendance" && Boolean(openSession),
  });

  const [editingClass, setEditingClass] = useState<TeacherClassSummary | null>(null);
  const [pausing, setPausing] = useState<TeacherClassSummary | null>(null);
  const [editing, setEditing] = useState<ClassAssignment | "new" | null>(null);
  const [removing, setRemoving] = useState<ClassAssignment | null>(null);
  const pause = useMutation({
    mutationFn: (item: TeacherClassSummary) =>
      item.status === "Paused"
        ? teacherClassesApi.resume(item.classId)
        : teacherClassesApi.pause(item.classId),
    onSuccess: async (_, item) => {
      setPausing(null);
      await refreshSpace();
      toast.success(item.status === "Paused" ? "Lớp đã hoạt động lại." : "Đã tạm ngưng lớp.");
    },
    onError: (cause) => toast.error(classErrorMessage(cause)),
  });

  const range = periodRange(period);
  const periodAssignments = (assignments.data ?? []).filter((item) => inPeriod(item, range));
  const periodIds = new Set(
    periodAssignments.filter((item) => item.status === "Published").map((item) => item.id),
  );
  const assignment = assignments.data?.find((item) => item.id === assignmentId);
  const student = gradebook.data?.rows.find((row) => row.studentId === studentId);

  const toggle = (item: ClassAssignment) => {
    const status = item.status === "Published" ? "Draft" : "Published";
    actions.setStatus.mutate(
      { id: item.id, status },
      {
        onSuccess: () => toast.success(status === "Published" ? "Đã giao bài." : "Đã ẩn bài."),
        onError: (cause) => toast.error(assignmentErrorMessage(cause)),
      },
    );
  };
  const assignmentMenu = (item: ClassAssignment) => {
    if (!canManage) return null;
    const items: MenuItem[] = [
      ...(item.kind === "FileAssignment"
        ? [
            {
              label: "Chấm bài nộp",
              icon: <ClipboardCheck size={15} />,
              onSelect: () => update({ assignment: item.id, view: "assignments", student: null }),
            },
          ]
        : []),
      { label: "Sửa", icon: <Pencil size={15} />, onSelect: () => setEditing(item) },
      item.status === "Published"
        ? { label: "Ẩn khỏi học viên", icon: <EyeOff size={15} />, onSelect: () => toggle(item) }
        : { label: "Giao bài", icon: <Eye size={15} />, onSelect: () => toggle(item) },
      {
        label: "Xóa",
        icon: <Trash2 size={15} />,
        tone: "danger",
        onSelect: () => setRemoving(item),
      },
    ];
    return (
      <Menu
        portal
        label={`Thao tác ${item.title}`}
        items={items}
        icon={<MoreVertical size={16} />}
      />
    );
  };

  const side = (focus?: ReactNode) => (
    <StatsPanel
      classId={current ? current.classId : null}
      gradebook={current ? gradebook.data : undefined}
      focus={focus}
      period={period}
      onPeriod={setPeriod}
    />
  );

  const dialogs = (
    <>
      {editingClass && (
        <ClassInfoForm
          classId={editingClass.classId}
          name={editingClass.name}
          description={editingClass.description}
          onClose={() => setEditingClass(null)}
          onSaved={() => {
            setEditingClass(null);
            void refreshSpace();
            toast.success("Đã lưu thông tin lớp.");
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(pausing)}
        title="Tạm ngưng lớp?"
        description="Học viên sẽ nhận thông báo và không vào làm bài được cho tới khi lớp hoạt động lại."
        confirmLabel="Tạm ngưng"
        tone="danger"
        pending={pause.isPending}
        onClose={() => setPausing(null)}
        onConfirm={() => pausing && pause.mutate(pausing)}
      />
    </>
  );

  // Links from before the gradebook had its own page.
  if (classId && params.get("view") === "gradebook")
    return <Navigate replace to={`/teacher/classes/${classId}/gradebook`} />;

  // ── Danh sách lớp ──
  if (!classId || (summaries.isSuccess && !current)) {
    return (
      <>
        <SpaceGrid
          title="Lớp học"
          body={
            summaries.isPending ? (
              <p className={styles.status}>Đang tải lớp học…</p>
            ) : summaries.isError ? (
              <p className={styles.status}>Không tải được lớp học.</p>
            ) : classList.length === 0 ? (
              <p className={styles.status}>Bạn chưa được phân công lớp nào.</p>
            ) : (
              <ClassCards
                classes={classList}
                weekWork={weekWork}
                onOpen={(item) => update({ class: item.classId, view: "assignments" })}
                onEdit={setEditingClass}
                onTogglePause={(item) =>
                  item.status === "Paused" ? pause.mutate(item) : setPausing(item)
                }
              />
            )
          }
          side={side()}
        />
        {dialogs}
      </>
    );
  }

  // ── Một lớp ──
  const picked =
    assignment && gradebook.data?.assignments.find((item) => item.id === assignment.id);
  const grading = view === "assignments" && assignment?.kind === "FileAssignment";
  const gradingStudentId =
    studentId ??
    gradebook.data?.rows.find((row) =>
      row.cells.some(
        (cell) =>
          cell.assignmentId === assignmentId &&
          (cell.submissionCount || cell.latestSubmissionId || cell.submittedAt),
      ),
    )?.studentId ??
    gradebook.data?.rows[0]?.studentId ??
    null;
  const left = assignment ? (
    <StudentBoard
      eyebrow={formatDueAt(assignment.dueAt)}
      title={assignment.title}
      gradebook={gradebook.data}
      loading={gradebook.isPending}
      error={gradebook.isError}
      assignmentId={assignment.id}
      onClose={() => update({ assignment: null, student: null })}
      onSelectStudent={grading ? (id) => update({ student: id }) : undefined}
      selectedStudentId={grading ? gradingStudentId : undefined}
    />
  ) : student ? (
    <StudentBoard
      eyebrow="Bài tập trong kỳ"
      title={student.name}
      gradebook={gradebook.data}
      loading={gradebook.isPending}
      error={gradebook.isError}
      studentId={student.studentId}
      assignmentIds={periodIds}
      onClose={() => update({ student: null })}
    />
  ) : undefined;
  const focus =
    view === "attendance"
      ? openSession && <SessionBox session={openSession} roster={roster.data} />
      : assignment && (
          <section className={styles.box} data-tone="blue" aria-labelledby="assignment-title">
            <div>
              <p className={styles.eyebrow}>Bài này</p>
              <h2 id="assignment-title">{assignment.title}</h2>
            </div>
            <div className={styles.stats}>
              <Stat
                value={picked?.completedCount ?? 0}
                of={gradebook.data?.summary.studentCount}
                label="Đã nộp"
                tone="blue"
              />
              <Stat value={picked?.overdueCount ?? 0} label="Quá hạn" tone="pink" />
              <Stat
                value={
                  picked?.averagePercent == null ? "–" : `${Math.round(picked.averagePercent)}%`
                }
                label="Điểm TB"
              />
              <Stat
                value={
                  assignment.kind === "FileAssignment"
                    ? (assignment.maxScore ?? 100).toLocaleString("vi-VN")
                    : assignment.questionCount
                }
                label={assignment.kind === "FileAssignment" ? "Điểm tối đa" : "Số câu"}
              />
            </div>
          </section>
        );

  return (
    <>
      <SpaceGrid
        head={
          <>
            <button
              type="button"
              className={styles.back}
              aria-label="Về danh sách lớp"
              onClick={() => setParams({}, { replace: true })}
            >
              <ArrowLeft size={17} />
            </button>
            <h1>
              {current?.name}
              {current?.status === "Paused" && <span>Tạm ngưng</span>}
            </h1>
            <div className={styles.headEnd}>
              <div className={styles.switch} role="group" aria-label="Nội dung lớp">
                <button
                  type="button"
                  aria-pressed={view === "room"}
                  onClick={() => openView("room")}
                >
                  Phòng học
                </button>
                {env.classroomPosts && (
                  <button
                    type="button"
                    aria-pressed={view === "posts"}
                    onClick={() => openView("posts")}
                  >
                    Bài đăng
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={view === "assignments"}
                  onClick={() => openView("assignments")}
                >
                  Bài tập
                </button>
                <button
                  type="button"
                  aria-pressed={view === "students" || view === "attendance"}
                  onClick={() => openView("students")}
                >
                  Danh sách học sinh
                </button>
                <button
                  type="button"
                  aria-pressed={view === "materials"}
                  onClick={() => openView("materials")}
                >
                  Tài liệu
                </button>
              </div>
              {view === "assignments" && canManage && (
                <button
                  type="button"
                  className={styles.headButton}
                  onClick={() => setEditing("new")}
                >
                  <Plus size={15} /> Giao bài
                </button>
              )}
              {view === "room" && current?.status === "Active" && (
                <button
                  type="button"
                  className={styles.headButton}
                  disabled={detail.isPending}
                  onClick={addSession}
                >
                  <Plus size={15} /> Thêm buổi học
                </button>
              )}
              <Link to={`/teacher/classes/${classId}/gradebook`} className={styles.headButton}>
                <ClipboardList size={15} /> Sổ điểm
              </Link>
            </div>
          </>
        }
        flush={grading}
        large
        left={left}
        body={
          <>
            {(view === "students" || view === "attendance") && (
              <div
                className={`${styles.switch} ${styles.subSwitch}`}
                role="group"
                aria-label="Học sinh"
              >
                <button
                  type="button"
                  aria-pressed={view === "students"}
                  onClick={() => openView("students")}
                >
                  Danh sách
                </button>
                <button
                  type="button"
                  aria-pressed={view === "attendance"}
                  onClick={() => openView("attendance")}
                >
                  Điểm danh & chi tiết buổi học
                </button>
              </div>
            )}
            {view === "assignments" ? (
              grading && assignment ? (
                gradebook.isPending ? (
                  <p className={styles.status}>Đang mở không gian chấm bài…</p>
                ) : gradebook.isError ? (
                  <p className={styles.status} role="alert">
                    Không tải được sổ điểm.{" "}
                    <button onClick={() => void gradebook.refetch()}>Thử lại</button>
                  </p>
                ) : (
                  <FileSubmissionManager
                    key={`${assignment.id}:${gradingStudentId}`}
                    embedded
                    selectedStudentId={gradingStudentId}
                    classId={classId}
                    assignment={assignment}
                    gradebook={gradebook.data}
                    onClose={() => update({ assignment: null, student: null })}
                    onChanged={refreshSpace}
                  />
                )
              ) : assignments.isError ? (
                <p className={styles.status}>{assignmentErrorMessage(assignments.error)}</p>
              ) : (
                <AssignmentTable
                  assignments={periodAssignments}
                  gradebook={gradebook.data}
                  loading={assignments.isPending}
                  selectedId={assignmentId}
                  onSelect={(item) => update({ assignment: item.id, student: null })}
                  actions={assignmentMenu}
                />
              )
            ) : view === "students" ? (
              <StudentTable
                gradebook={gradebook.data}
                loading={gradebook.isPending}
                error={gradebook.isError}
                assignmentIds={periodIds}
                selectedId={studentId}
                onSelect={(row) => update({ student: row.studentId })}
              />
            ) : view === "room" ? (
              <ClassLearningRoom
                key={classId}
                classId={classId}
                role="teacher"
                classStatus={current?.status ?? ""}
              />
            ) : view === "attendance" ? (
              <SessionTab
                sessions={extra ? [extra, ...classSessions.sessions] : classSessions.sessions}
                selectedId={openSession?.id ?? null}
                loading={classSessions.query.isPending || fetched.isLoading}
                error={classSessions.query.error}
                onRetry={() => void classSessions.query.refetch()}
                onSelect={(id) => update({ session: id })}
              >
                {openSession && (
                  <TeacherSessionDetail
                    key={openSession.id}
                    inline
                    sessionId={openSession.id}
                    teacherId={user?.id}
                    teacherName={user?.fullName}
                    canManage={current?.status === "Active"}
                    canManageMaterials={!summaries.isError}
                    now={sessionActions.now}
                    onEdit={(item) => void sessionActions.openEdit(item)}
                    onCancel={sessionActions.startCancel}
                    onComplete={sessionActions.startComplete}
                  />
                )}
              </SessionTab>
            ) : view === "posts" ? (
              <ClassroomPosts classId={classId} space="teacher" />
            ) : current ? (
              <ClassroomMaterials
                key={classId}
                classId={classId}
                space
                canManage={!summaries.isError}
                startDate={current.startDate}
                endDate={current.endDate}
              />
            ) : null}
          </>
        }
        side={side(focus)}
      />
      {editing && classId && (
        <AssignmentForm
          key={editing === "new" ? "new" : editing.id}
          classId={classId}
          assignment={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(status) => {
            const created = editing === "new";
            setEditing(null);
            void refreshSpace();
            toast.success(created && status === "Published" ? "Đã giao bài." : "Đã lưu bài tập.");
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Xóa bài tập?"
        description={removing?.title}
        confirmLabel="Xóa"
        tone="danger"
        pending={actions.remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          actions.remove.mutate(removing.id, {
            onSuccess: () => {
              if (removing.id === assignmentId) update({ assignment: null });
              setRemoving(null);
              toast.success("Đã xóa bài tập.");
            },
            onError: (cause) => toast.error(assignmentErrorMessage(cause)),
          })
        }
      />
      {sessionActions.dialogs}
      {dialogs}
    </>
  );
}
