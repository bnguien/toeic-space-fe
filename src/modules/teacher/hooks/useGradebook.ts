import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gradebookApi } from "../api/gradebook.api";
import type { GradebookDto, GradebookQueryParams } from "../types/gradebook.types";

export const gradebookKeys = {
  all: ["teacher", "gradebook"] as const,
  class: (classId: string) => [...gradebookKeys.all, "class", classId] as const,
  detail: (classId: string, params: GradebookQueryParams) =>
    [...gradebookKeys.class(classId), "board", params] as const,
  studentProgress: (classId: string, studentId: string) =>
    [...gradebookKeys.class(classId), "student", studentId] as const,
};

export function useClassGradebook(classId: string, params: GradebookQueryParams) {
  return useQuery({
    queryKey: gradebookKeys.detail(classId, params),
    queryFn: ({ signal }) => gradebookApi.getGradebook(classId, params, signal),
    enabled: Boolean(classId),
    placeholderData: keepPreviousData,
  });
}

/** Every student of the class (the board is paged), for per-assignment progress and grading. */
export const fullGradebookQuery = (classId: string) => ({
  queryKey: [...gradebookKeys.class(classId), "full"],
  queryFn: async ({ signal }: { signal: AbortSignal }): Promise<GradebookDto> => {
    const first = await gradebookApi.getGradebook(classId, { page: 1, pageSize: 100 }, signal);
    const rows = [...first.rows];
    for (let page = 2; rows.length < first.total; page += 1) {
      const next = await gradebookApi.getGradebook(classId, { page, pageSize: 100 }, signal);
      if (!next.rows.length) break;
      rows.push(...next.rows);
    }
    return { ...first, rows };
  },
});

export const useFullGradebook = (classId: string | null) =>
  useQuery({ ...fullGradebookQuery(classId ?? ""), enabled: Boolean(classId) });

export function useStudentProgress(classId: string, studentId: string | null) {
  return useQuery({
    queryKey: gradebookKeys.studentProgress(classId, studentId ?? ""),
    queryFn: ({ signal }) => gradebookApi.getStudentProgress(classId, studentId!, signal),
    enabled: Boolean(classId && studentId),
  });
}

export function useToggleGradebookPublication(classId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, published }: { assignmentId: string; published: boolean }) =>
      gradebookApi.setPublication(classId, assignmentId, published),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: gradebookKeys.class(classId) }),
        queryClient.invalidateQueries({ queryKey: ["assignments", "staff", classId] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "class-reports"] }),
      ]);
    },
  });
}
