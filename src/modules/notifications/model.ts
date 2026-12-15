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
export function destination(n: NotificationDto, role: UserRole) {
  const { navigationPath: path, relatedEntityId: id, type } = n;
  if (path && (path === "/profile" || allowed[role].test(path))) return path;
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
