import { isAxiosError } from "axios";
import type { UserRole } from "@/modules/auth";
import { centers, destination, validId, type NotificationDto } from "./model";

export const isMaterialNotice = (type: string) =>
  type === "ClassroomMaterialAdded" || type === "ClassroomMaterialPublished";

/**
 * Material notices name only the material, so look for its class among the recipient's own classes.
 * Loaded on demand: the class modules are not part of the notification bell.
 */
async function materialDestination(n: NotificationDto, role: UserRole) {
  if (role === "Admin") return "/admin/classes/list";
  const student = role === "User";
  const list = student ? "/my-classes?tab=classes" : "/teacher/classes";
  const id = n.relatedEntityId;
  if (!id || !validId(id)) return list;
  const { signal } = new AbortController();
  try {
    const [{ materialsApi }, classIds] = await Promise.all([
      import("@/modules/classroom"),
      student
        ? import("@/modules/student").then(async ({ studentClassesApi }) =>
            (await studentClassesApi.list({ page: 1, pageSize: 100 }, signal)).items.map(
              (item) => item.id,
            ),
          )
        : import("@/modules/teacher").then(async ({ teacherSpaceApi }) =>
            (await teacherSpaceApi.classSummaries(signal)).map((item) => item.classId),
          ),
    ]);
    for (const classId of classIds) {
      try {
        await materialsApi.get(classId, id, signal);
        return student
          ? `/my-classes/${classId}?tab=materials`
          : `/teacher/classes?class=${classId}&view=materials`;
      } catch (cause) {
        // Not in this class: try the next one.
        if (!isAxiosError(cause) || ![403, 404].includes(cause.response?.status ?? 0)) throw cause;
      }
    }
  } catch {
    // The class list is always a safe place to land.
  }
  return list;
}

/** The screen a notice opens: its resource, else the notice itself in the notification center. */
export const openPath = async (n: NotificationDto, role: UserRole) =>
  isMaterialNotice(n.type)
    ? materialDestination(n, role)
    : (destination(n, role) ?? `${centers[role]}/${encodeURIComponent(n.id)}`);
