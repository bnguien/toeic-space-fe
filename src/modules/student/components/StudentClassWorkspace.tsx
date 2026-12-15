import { BookOpen, ClipboardList, FolderOpen, MessageSquare, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { env } from "@/config/env";
import { Button } from "@/modules/admin";
import {
  StudentAssignmentDetail,
  assignmentErrorMessage,
  useMyAssignments,
} from "@/modules/assignments";
import {
  ClassroomMaterials,
  ClassroomPosts,
  WorkspaceTabs,
  materialsApi,
  useClassPostFeed,
  type WorkspaceTab,
} from "@/modules/classroom";
import { ClassLearningRoom } from "@/modules/teacher";
import type { StudentClassOverview } from "../hooks/useStudentClassOverview";
import type { StudentClass } from "../types/student-class.types";
import { StudentAssignments } from "./StudentAssignments";
import { StudentClassAside } from "./StudentClassAside";
import { StudentResultsTab } from "./StudentResultsTab";
import styles from "./StudentAssignments.module.css";
import page from "./StudentClassDetail.module.css";

type Tab = "posts" | "learn" | "assignments" | "materials" | "results";
const tabs: WorkspaceTab<Tab>[] = [
  // Posts only exist where the backend enables them.
  ...(env.classroomPosts
    ? [{ value: "posts" as const, label: "Bài đăng", icon: <MessageSquare size={18} /> }]
    : []),
  { value: "learn", label: "Vào học", icon: <BookOpen size={18} /> },
  { value: "assignments", label: "Bài tập", icon: <ClipboardList size={18} /> },
  { value: "materials", label: "Tài liệu", icon: <FolderOpen size={18} /> },
  { value: "results", label: "Kết quả học tập", icon: <TrendingUp size={18} /> },
];

/** One assignment, opened from the list, a post or a notification. */
function OpenAssignment({ classroom, id }: { classroom: StudentClass; id: string }) {
  const navigate = useNavigate();
  const assignments = useMyAssignments(classroom.id);
  const back = () => navigate(`/my-classes/${classroom.id}?tab=assignments`);
  if (assignments.isPending)
    return (
      <p className={styles.state} role="status">
        Đang mở bài tập…
      </p>
    );
  const assignment = assignments.data?.find((item) => item.id === id);
  if (!assignment)
    return (
      <div className={styles.state} role="alert">
        <p>
          {assignments.isError
            ? assignmentErrorMessage(assignments.error)
            : "Bài tập không còn tồn tại hoặc chưa được giao cho bạn."}
        </p>
        <Button size="sm" onClick={back}>
          Về danh sách bài tập
        </Button>
      </div>
    );
  return (
    <StudentAssignmentDetail
      key={assignment.id}
      assignment={assignment}
      className={classroom.name}
      onClose={back}
    />
  );
}

/** Sections of one enrolled class; the open section is in the URL (`?tab=`). */
export function StudentClassWorkspace({
  classroom,
  overview,
  notice,
  assignmentId,
}: {
  classroom: StudentClass;
  overview: StudentClassOverview;
  /** Shown above the section, e.g. why the class is read-only. */
  notice?: ReactNode;
  assignmentId?: string;
}) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  // Only reads what the open feed already loaded; the count appears once posts have been seen.
  const posts = useClassPostFeed(classroom.id, false);
  // Same cache entry as the materials section.
  const materials = useQuery({
    queryKey: ["classroom-materials", classroom.id],
    queryFn: ({ signal }) => materialsApi.list(classroom.id, signal),
    staleTime: 30_000,
    retry: false,
  });
  const materialCount = materials.data?.filter((item) => item.status === "Published").length;
  const requested = params.get("tab");
  // Notifications name the assignment or the meeting in the query string.
  const linked = params.get("assignmentId") ?? params.get("assignment");
  if (!assignmentId && linked)
    return (
      <Navigate
        replace
        to={`/my-classes/${classroom.id}/assignments/${encodeURIComponent(linked)}`}
      />
    );
  const tab: Tab = assignmentId
    ? "assignments"
    : (tabs.find((item) => item.value === requested)?.value ??
      (params.has("session") || params.has("meetingId") ? "learn" : tabs[0].value));

  const notes: Partial<Record<Tab, string | false | undefined>> = {
    posts: posts.data?.pages[0]?.totalCount.toLocaleString("vi-VN"),
    learn: overview.upcoming.length > 0 && `${overview.upcoming.length} sắp tới`,
    materials: materialCount ? String(materialCount) : undefined,
    assignments: overview.todo.length > 0 && `${overview.todo.length} cần nộp`,
  };
  const section = assignmentId ? (
    <OpenAssignment classroom={classroom} id={assignmentId} />
  ) : tab === "posts" ? (
    <ClassroomPosts classId={classroom.id} space="student" teacherId={classroom.teacherId} />
  ) : tab === "assignments" ? (
    <StudentAssignments classId={classroom.id} />
  ) : tab === "materials" ? (
    <ClassroomMaterials classId={classroom.id} canManage={false} />
  ) : tab === "results" ? (
    <StudentResultsTab classId={classroom.id} />
  ) : (
    <ClassLearningRoom
      classId={classroom.id}
      role="student"
      teacherId={classroom.teacherId}
      teacherName={classroom.teacherName}
    />
  );

  return (
    <>
      <div className={page.tabBar}>
        <WorkspaceTabs
          variant="line"
          tabs={tabs.map((item) => ({ ...item, note: notes[item.value] || undefined }))}
          value={tab}
          onChange={(next) =>
            navigate(`/my-classes/${classroom.id}?tab=${next}`, { replace: !assignmentId })
          }
        />
      </div>
      <div className={page.frame}>
        {/* Results and an open assignment need the whole width. */}
        <div className={page.columns}>
          <div className={page.main}>
            {notice}
            {section}
          </div>
          {!assignmentId && tab !== "results" && (
            <StudentClassAside classroom={classroom} overview={overview} />
          )}
        </div>
      </div>
    </>
  );
}
