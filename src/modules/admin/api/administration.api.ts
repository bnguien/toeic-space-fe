import { z } from "zod";
import { httpClient } from "@/services/http";
import { parseResponse } from "./schemas";

const identity = "/identity/api/v1/admin";
const applications = identity + "/teacher-applications";
const settings = identity + "/settings";
const courses = "/content/api/v1/admin/teacher-courses";
const performance = "/assessment/api/v1/admin/student-performance";

const id = z.string().uuid();
const count = z.number().int().nonnegative();
const page = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), totalCount: count });
const application = z.object({
  id,
  userId: id,
  fullName: z.string(),
  email: z.string(),
  statement: z.string(),
  submittedAt: z.string(),
  status: z.enum(["Pending", "Approved", "Rejected"]),
  eligible: z.boolean(),
  reviewedAt: z.string().nullish(),
  reviewNote: z.string().nullish(),
});
const config = z.object({
  allowEmailRegistration: z.boolean(),
  allowTeacherApplications: z.boolean(),
  teacherInstructions: z.string(),
  version: count,
  updatedAt: z.string().nullish(),
});
const course = z.object({
  id,
  code: z.string(),
  title: z.string(),
  status: z.enum(["Draft", "Published", "Archived"]),
  teacherId: id.nullish(),
  version: count,
  updatedAt: z.string(),
});
const directory = z.array(z.object({ id, fullName: z.string(), eligible: z.boolean() }));
const metrics = z.array(
  z.object({
    userId: id,
    attempts: count,
    completed: count,
    correct: count,
    questions: count,
    bestFullTest: count.nullish(),
    lastStartedAt: z.string(),
  }),
);

export type TeacherApplication = z.infer<typeof application>;
export type TeacherCourse = z.infer<typeof course>;
export type SystemSettings = z.infer<typeof config>;
export type PerformanceRow = z.infer<typeof metrics>[number];

type Filters = { search?: string; page: number; pageSize: number };
function batch(ids: string[]) {
  const params = new URLSearchParams();
  for (const value of ids) params.append("ids", value);
  return params;
}

export const administrationApi = {
  async applications(params: Filters & { status: string }, signal: AbortSignal) {
    const { data } = await httpClient.get(applications, { params, signal });
    return parseResponse(page(application), data, applications);
  },
  async review(input: { id: string; approve: boolean; note: string }) {
    const url = applications + "/" + input.id + "/decision";
    const { data } = await httpClient.put(url, { approve: input.approve, note: input.note });
    return parseResponse(id, data, url);
  },
  async courses(
    params: Filters & { teacherId?: string; unassigned: boolean },
    signal: AbortSignal,
  ) {
    const { data } = await httpClient.get(courses, { params, signal });
    return parseResponse(page(course), data, courses);
  },
  async teachers(ids: string[], signal: AbortSignal) {
    const url = identity + "/teachers/directory";
    const { data } = await httpClient.get(url, { params: batch(ids), signal });
    return parseResponse(directory, data, url);
  },
  async assign(input: { course: TeacherCourse; teacherId: string | null }) {
    const url = courses + "/" + input.course.id;
    const { data } = await httpClient.put(url, {
      teacherId: input.teacherId,
      expectedVersion: input.course.version,
    });
    return parseResponse(count, data, url);
  },
  async performance(ids: string[], days: number, signal: AbortSignal) {
    const params = batch(ids);
    params.set("days", String(days));
    const { data } = await httpClient.get(performance, { params, signal });
    return parseResponse(metrics, data, performance);
  },
  async settings(signal: AbortSignal) {
    return parseResponse(config, (await httpClient.get(settings, { signal })).data, settings);
  },
  async saveSettings(input: SystemSettings) {
    const { allowEmailRegistration, allowTeacherApplications, teacherInstructions, version } =
      input;
    const body = { allowEmailRegistration, allowTeacherApplications, teacherInstructions, version };
    return parseResponse(config, (await httpClient.put(settings, body)).data, settings);
  },
};
