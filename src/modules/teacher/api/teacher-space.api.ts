import { httpClient } from "@/services/http";
import type { TeacherClassSummary, TeachingStats } from "../types/teacher-space.types";

const teachers = "/classroom/api/v1/teachers/me";

export const teacherSpaceApi = {
  stats: async (query: { classId?: string; from?: string; to?: string }, signal?: AbortSignal) =>
    (await httpClient.get<TeachingStats>(`${teachers}/teaching-stats`, { params: query, signal }))
      .data,
  classSummaries: async (signal?: AbortSignal) =>
    (await httpClient.get<TeacherClassSummary[]>(`${teachers}/class-summaries`, { signal })).data,
  /** Test series of the question bank (ETS 2024, …) with their test counts. */
  testCategories: async (signal?: AbortSignal) =>
    (
      await httpClient.get<{ category: string; testCount: number; years: number[] }[]>(
        "/assessment/api/v1/tests/categories",
        { signal },
      )
    ).data,
};
