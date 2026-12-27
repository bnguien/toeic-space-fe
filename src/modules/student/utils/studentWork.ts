import type { StudentAssignment } from "@/modules/assignments";
import type { CellStatus, StudentProgressDto } from "@/modules/teacher";

/** The gradebook knows what counts as done; without it, an assignment's own flag is used. */
export const isDone = (assignment: StudentAssignment, status: CellStatus | undefined) =>
  status ? !["NotStarted", "Overdue"].includes(status) : assignment.hasSubmitted;

export const cellStatuses = (results: StudentProgressDto | undefined) =>
  new Map(results?.summary.cells.map((cell) => [cell.assignmentId, cell.status]));

const dueTime = (item: StudentAssignment) => (item.dueAt ? Date.parse(item.dueAt) : Infinity);

/** Unfinished first, then the nearest deadline. */
export const sortWork = (items: StudentAssignment[], statuses: Map<string, CellStatus>) =>
  [...items].sort(
    (a, b) =>
      Number(isDone(a, statuses.get(a.id))) - Number(isDone(b, statuses.get(b.id))) ||
      // Equal (also two without a deadline) falls through to the title.
      (dueTime(a) === dueTime(b) ? 0 : dueTime(a) - dueTime(b)) ||
      a.title.localeCompare(b.title, "vi"),
  );
