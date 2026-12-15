import type { UserRole } from "@/modules/auth";

export interface NotificationDto {
  id: string;
  title: string;
  body: string;
  type: string;
  source: string;
  relatedEntityId: string | null;
  navigationPath: string | null;
  createdAt: string;
  readAt: string | null;
  isRead: boolean;
}
export interface UnreadCountDto {
  count: number;
}
export interface PaginatedResult<T> {
  items: T[];
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}
export type Page = PaginatedResult<NotificationDto>;
export const centers = {
  Admin: "/admin/system/notifications",
  Teacher: "/teacher/notifications",
  User: "/notifications",
};
export const validId = (id: string) => /^[\w-]+$/.test(id);
const allowed = {
  Admin: /^\/admin\/(?:classes\/list|courses\/list)(?:\/[\w-]+)?$/,
  Teacher: /^\/teacher\/(?:settings|schedule|classes(?:\?class=[\w-]+)?)$/,
  User: /^\/(?:orders\/[\w-]+|my-classes(?:\/[\w-]+|\?tab=calendar)?|my-courses(?:\/[\w-]+(?:\/lessons\/[\w-]+)?)?|practice\/attempts\/[\w-]+\/result)$/,
};
/** Query values a class link may carry; anything else makes the whole path untrusted. */
const classParams = new Set([
  "tab",
  "view",
  "class",
  "session",
  "meetingId",
  "assignmentId",
  "assignment",
  "postId",
  "postType",
  "referenceId",
  "resourceKind",
  "replyId",
]);
const classPages = {
  Admin: /^\/admin\/classes\/list\/[\w-]+$/,
  Teacher: /^\/teacher\/classes$/,
  User: /^\/my-classes\/[\w-]+(?:\/assignments\/[\w-]+)?$/,
};

/** A class link sent by the backend, when it opens the recipient's own class page. */
function classPath(path: string, role: UserRole) {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\%\s#]/.test(path)) return null;
  const [pathname, query = ""] = path.split("?", 2);
  if (!query || !classPages[role].test(pathname)) return null;
  const params = new URLSearchParams(query);
  for (const [key, value] of params) if (!classParams.has(key) || !validId(value)) return null;
  if (role === "Teacher" && !params.has("class")) return null;
  return `${pathname}?${params}`;
}

/** One section of a class in the recipient's own workspace. */
function classSection(
  id: string,
  role: UserRole,
  section?: { admin?: string; teacher?: string; user?: string },
) {
  if (role === "Admin")
    return `/admin/classes/list/${id}${section?.admin ? `?tab=${section.admin}` : ""}`;
  if (role === "Teacher" && section?.teacher === "gradebook")
    return `/teacher/classes/${id}/gradebook`;
  if (role === "Teacher")
    return `/teacher/classes?class=${id}${section?.teacher ? `&view=${section.teacher}` : ""}`;
  return `/my-classes/${id}${section?.user ? `?tab=${section.user}` : ""}`;
}

/** Class and account activity. `undefined` means the type is not one of these. */
function activityDestination(type: string, id: string | null, role: UserRole) {
  const classes = {
    Admin: "/admin/classes/list",
    Teacher: "/teacher/classes",
    User: "/my-classes",
  };
  const calendar = {
    Admin: "/admin/classes/list",
    Teacher: "/teacher/schedule",
    User: "/my-classes?tab=calendar",
  };
  switch (type) {
    // The recipient can no longer open the class itself.
    case "StudentWithdrawn":
      return role === "User" || !id ? classes[role] : classSection(id, role);
    case "TeacherUnassigned":
      return classes[role];
    case "StudentEnrolled":
    case "StudentsJoined":
      return id
        ? classSection(id, role, { admin: "enrollments", teacher: "students" })
        : classes[role];
    case "TeacherAssigned":
    case "ClassTeacherChanged":
    case "ClassStarted":
    case "ClassCompleted":
    case "ClassPaused":
    case "ClassResumed":
    case "ClassUpdated":
      return id ? classSection(id, role) : classes[role];
    case "AssignmentPublished":
    case "AssignmentFilesSubmitted":
      return id
        ? classSection(id, role, {
            admin: "assignments",
            teacher: "assignments",
            user: "assignments",
          })
        : classes[role];
    case "AssignmentOverdue":
    case "AssignmentFeedbackPublished":
    case "GradePublished":
    case "GradeUnpublished":
      return id
        ? classSection(id, role, { admin: "gradebook", teacher: "gradebook", user: "results" })
        : classes[role];
    // These name a schedule, which has no page of its own.
    case "ScheduleCreated":
      return calendar[role];
    case "SessionAdded":
    case "SessionUpdated":
    case "SessionCancelled":
    case "MeetChanged":
      if (!id || role === "Admin") return calendar[role];
      return role === "User" ? `/my-classes/sessions/${id}` : `/teacher/schedule?session=${id}`;
    case "AttendanceAbsent":
    case "AttendanceAdjusted":
      return role === "User" ? "/my-classes?tab=attendance" : calendar[role];
    // These name a post or a meeting; the class is in navigationPath, handled before this.
    case "ClassPostCreated":
    case "ClassPostReplyCreated":
    case "InstantMeetingStarted":
    case "InstantMeetingEnded":
      return classes[role];
    case "AccountActivated":
    case "AccountSuspended":
    case "AccountUnlocked":
    case "PasswordChanged":
    case "RoleChanged":
      return role === "Teacher" ? "/teacher/settings" : "/profile";
  }
  return undefined;
}

export function destination(n: NotificationDto, role: UserRole) {
  const { navigationPath: path, relatedEntityId: id, type } = n;
  if (path && (path === "/profile" || allowed[role].test(path))) return path;
  const linked = path ? classPath(path, role) : null;
  if (linked) return linked;
  const activity = activityDestination(type, id && validId(id) ? id : null, role);
  if (activity !== undefined) return activity;
  if (type === "ActiveAccountCreated") return role === "Teacher" ? "/teacher/settings" : "/profile";
  if (!id || !validId(id)) return null;
  if (type === "ClassEnrolled" || type === "ScheduleChanged") {
    // Student detail includes the session list.
    if (role === "User") return "/my-classes/" + id;
    if (role === "Admin") return "/admin/classes/list/" + id;
    return "/teacher/classes?class=" + id;
  }
  if (role === "User") {
    if (type === "ExamAttemptScored") return "/practice/attempts/" + id + "/result";
    if (type === "PaymentSucceeded") return "/orders/" + id;
    if (type === "CourseEnrolled") return "/my-courses/" + id;
  }
  return null;
}
/**
 * Cached data a notice makes stale, as query key prefixes. The notice is only a signal: every
 * screen reads the change again through its own API.
 */
export function affectedQueries(type: string): string[][] {
  const classes = [
    ["teacher", "classes"],
    ["teacher", "space"],
    ["student", "classes"],
    ["student", "workspace"],
  ];
  const sessions = [
    ["calendar"],
    ["teacher", "class-sessions"],
    ["teacher", "session"],
    ["teacher", "space"],
    ["student", "class-sessions"],
    ["student", "class-session"],
    ["student", "workspace"],
  ];
  const work = [
    ["assignments"],
    ["teacher", "gradebook"],
    ["teacher", "space"],
    ["student", "results"],
  ];
  if (type === "ClassPostCreated" || type === "ClassPostReplyCreated") return [];
  if (type.startsWith("InstantMeeting")) return [["instant-meeting"]];
  if (type.startsWith("ClassroomMaterial"))
    return [["classroom-materials"], ["classroom-material"]];
  if (type.startsWith("Session") || type.startsWith("Schedule") || type === "MeetChanged")
    return sessions;
  if (type.startsWith("Attendance"))
    return [
      ["student", "my-attendance"],
      ["student", "results"],
      ["teacher", "gradebook"],
      ["teacher", "space"],
    ];
  if (type.startsWith("Assignment") || type.startsWith("Grade")) return work;
  if (type.startsWith("Class")) return [...classes, ...work];
  if (type.startsWith("Student"))
    return [...classes, ["teacher", "class-students"], ["teacher", "gradebook"]];
  if (type === "TeacherAssigned" || type === "TeacherUnassigned") return [...classes, ...sessions];
  return [];
}

export const badge = (count: number) => (count > 99 ? "99+" : count > 0 ? String(count) : "");
export function readPage(page: Page, id: string | null, unread: boolean, now: string) {
  const matches = (n: NotificationDto) => !n.isRead && (!id || n.id === id);
  const items = unread
    ? page.items.filter((n) => !matches(n))
    : page.items.map((n) => (matches(n) ? { ...n, isRead: true, readAt: now } : n));
  const totalCount = unread ? (id ? Math.max(0, page.totalCount - 1) : 0) : page.totalCount;
  const totalPages = Math.ceil(totalCount / page.pageSize);
  return { ...page, items, totalCount, totalPages, hasNextPage: page.pageIndex < totalPages };
}
