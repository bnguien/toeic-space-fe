import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { assignmentKeys, classAssignmentsApi } from "@/modules/assignments";
import { sessionsApi, type SessionView } from "@/modules/admin";
import { loadAllPages } from "@/shared/utils/loadAllPages";
import { teacherSpaceApi } from "../api/teacher-space.api";
import type { StatsPeriod } from "../types/teacher-space.types";
import { fullGradebookQuery, gradebookKeys } from "./useGradebook";
import { teacherClassKeys } from "./useTeacherClasses";

export const spaceKeys = {
  all: ["teacher", "space"] as const,
  summaries: ["teacher", "space", "summaries"] as const,
  stats: (period: StatsPeriod, classId: string | null) =>
    ["teacher", "space", "stats", period, classId] as const,
  sessions: (month: string, classId: string | null) =>
    ["teacher", "space", "sessions", month, classId] as const,
  roster: (sessionId: string) => ["teacher", "space", "roster", sessionId] as const,
};

/** Local-time bounds of a period (week = Monday to Monday), sent as UTC ISO. "all" has no bounds. */
export function periodRange(period: StatsPeriod, now = new Date()): { from?: string; to?: string } {
  if (period === "all") return {};
  const from =
    period === "week"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
      : new Date(now.getFullYear(), now.getMonth(), 1);
  const to =
    period === "week"
      ? new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7)
      : new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

/** An assignment belongs to a period when its open window overlaps it. */
export function inPeriod(
  item: { availableFrom: string; dueAt: string | null },
  range: { from?: string; to?: string },
) {
  const opens = Date.parse(item.availableFrom);
  const closes = item.dueAt ? Date.parse(item.dueAt) : Number.POSITIVE_INFINITY;
  return (
    (!range.to || opens < Date.parse(range.to)) && (!range.from || closes >= Date.parse(range.from))
  );
}

export const useClassSummaries = () =>
  useQuery({
    queryKey: spaceKeys.summaries,
    queryFn: ({ signal }) => teacherSpaceApi.classSummaries(signal),
  });

export const useTeachingStats = (period: StatsPeriod, classId: string | null) =>
  useQuery({
    queryKey: spaceKeys.stats(period, classId),
    queryFn: ({ signal }) =>
      teacherSpaceApi.stats({ classId: classId ?? undefined, ...periodRange(period) }, signal),
  });

/** Every session of the visible month grid (6 weeks around `month`), all pages. */
export const useMonthSessions = (month: Date, classId: string | null) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const from = new Date(first);
  from.setDate(1 - ((first.getDay() + 6) % 7));
  const to = new Date(from);
  to.setDate(from.getDate() + 42);
  return useQuery({
    queryKey: spaceKeys.sessions(from.toISOString(), classId),
    queryFn: async ({ signal }) => {
      const items: SessionView[] = await loadAllPages((page) =>
        sessionsApi.list(
          {
            classId: classId ?? undefined,
            from: from.toISOString(),
            to: to.toISOString(),
            page,
            pageSize: 100,
          },
          signal,
        ),
      );
      return items.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
    },
  });
};

/** Refresh everything the workspace derives from classes, sessions and assignments. */
export const useRefreshSpace = () => {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: spaceKeys.all }),
      client.invalidateQueries({ queryKey: teacherClassKeys.all }),
      client.invalidateQueries({ queryKey: gradebookKeys.all }),
    ]);
};

export interface WeekWork {
  /** Published assignments whose window overlaps this week. */
  count: number;
  /** Every student has submitted every one of them. */
  allDone: boolean;
}

/** "Bài tập tuần này" of each class card, from the class's assignments and gradebook. */
export const useWeekWork = (classIds: string[]) => {
  const assignments = useQueries({
    queries: classIds.map((id) => ({
      queryKey: assignmentKeys.class(id),
      queryFn: ({ signal }: { signal: AbortSignal }) => classAssignmentsApi.list(id, signal),
    })),
  });
  const gradebooks = useQueries({ queries: classIds.map((id) => fullGradebookQuery(id)) });
  const week = periodRange("week");
  return new Map<string, WeekWork>(
    classIds.map((id, index) => {
      const ids = (assignments[index].data ?? [])
        .filter((item) => item.status === "Published" && inPeriod(item, week))
        .map((item) => item.id);
      const book = gradebooks[index].data;
      const allDone =
        ids.length > 0 &&
        !!book &&
        ids.every(
          (assignmentId) =>
            book.assignments.find((item) => item.id === assignmentId)?.completedCount ===
            book.summary.studentCount,
        );
      return [id, { count: ids.length, allDone }];
    }),
  );
};
