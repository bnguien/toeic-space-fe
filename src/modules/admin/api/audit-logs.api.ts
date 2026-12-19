import { z } from "zod";
import { httpClient } from "@/services/http";
import { parseResponse } from "./schemas";

export const auditServices = {
  identity: "Tài khoản",
  classroom: "Lớp học",
  assessment: "Ngân hàng đề",
  content: "Nội dung",
  payment: "Thanh toán",
  notification: "Thông báo",
} as const;
export type AuditService = keyof typeof auditServices;

const summary = z.object({
  id: z.string().uuid(),
  actorId: z.string().uuid(),
  entityType: z.string(),
  entityId: z.string(),
  entityName: z.string().nullish(),
  occurredAt: z.string(),
  action: z.string(),
});
const currentQuestion = z.object({
  part: z.string(),
  questionNumber: z.number().int().nullish(),
  testId: z.string().uuid().nullish(),
  passageId: z.string().uuid().nullish(),
  version: z.number().int(),
  deleted: z.boolean(),
  questionPreview: z.string().nullish(),
  explanation: z.string().nullish(),
  testCode: z.string().nullish(),
  testTitle: z.string().nullish(),
  passageTitle: z.string().nullish(),
});
export type CurrentQuestion = z.infer<typeof currentQuestion>;

const detail = summary.extend({
  previousValue: z.string().nullish(),
  newValue: z.string().nullish(),
  reason: z.string().nullish(),
  currentContext: currentQuestion.nullish(),
});
const page = z.object({
  items: z.array(summary),
  total: z.number().int().nonnegative(),
  names: z.record(z.string().uuid(), z.string()).optional(),
});
const actors = z.array(z.object({ id: z.string(), fullName: z.string() }));
const attendance = z.array(
  z.object({
    id: z.string(),
    studentId: z.string(),
    previousStatus: z.string().nullish(),
    newStatus: z.string().nullish(),
    action: z.string(),
    modifiedBy: z.string(),
    modifiedAt: z.string(),
    note: z.string().nullish(),
  }),
);

export type AuditSummary = z.infer<typeof summary>;
const base = (service: AuditService) => `/${service}/api/v1/admin/audit-logs`;

export const auditApi = {
  async list(service: AuditService, params: Record<string, string | number>, signal: AbortSignal) {
    const url = base(service);
    return parseResponse(page, (await httpClient.get(url, { params, signal })).data, url);
  },
  async detail(service: AuditService, id: string, signal: AbortSignal) {
    const url = `${base(service)}/${id}`;
    return parseResponse(detail, (await httpClient.get(url, { signal })).data, url);
  },
  async names(ids: string[], signal: AbortSignal) {
    const url = `${base("identity")}/actors`;
    const params = new URLSearchParams();
    ids.forEach((id) => params.append("ids", id));
    return parseResponse(actors, (await httpClient.get(url, { params, signal })).data, url);
  },
  async attendance(sessionId: string, signal: AbortSignal) {
    const url = `/classroom/api/v1/class-sessions/${sessionId}/attendance/audit`;
    return parseResponse(attendance, (await httpClient.get(url, { signal })).data, url);
  },
};
