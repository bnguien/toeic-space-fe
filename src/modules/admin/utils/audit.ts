import type { AuditService, AuditSummary, CurrentQuestion } from "../api/audit-logs.api";
import { DIFFICULTY_LABELS, STATUS_LABELS } from "../components/exam-bank/bank.constants";
import { ROLE_LABELS } from "./userManagement";

export const bankEntityLabels = {
  ToeicTest: "Đề thi",
  ToeicQuestion: "Câu hỏi",
  ToeicPassage: "Nhóm câu (Passage)",
  ToeicPracticeSet: "Bộ luyện tập",
  ToeicPracticeSetItem: "Liên kết câu hỏi với bộ luyện tập",
} as const;

export type BankAuditType = "ToeicTest" | "ToeicQuestion" | "ToeicPassage";

const entityLabels: Record<string, string> = {
  ...bankEntityLabels,
  User: "Tài khoản",
  TeacherApplication: "Đơn đăng ký giáo viên",
  SystemSettings: "Cấu hình hệ thống",
  Class: "Lớp học",
  ClassInstructor: "Phân công giảng dạy",
  ClassEnrollment: "Ghi danh",
  Center: "Cơ sở",
  Room: "Phòng học",
  ClassSchedule: "Lịch học",
  ClassSession: "Buổi học",
  AttendanceRecord: "Điểm danh",
  ClassAssignment: "Bài tập",
  ClassroomMaterial: "Tài liệu lớp học",
  GradebookPublication: "Công bố bảng điểm",
  GradebookReminder: "Nhắc nhở bảng điểm",
  ClassPost: "Bài đăng",
  ClassPostReply: "Phản hồi",
  ClassPostReaction: "Cảm xúc",
  ClassPostAttachment: "Tệp đính kèm",
  AssignmentStudentResult: "Kết quả bài tập",
  InstantMeeting: "Cuộc họp",
  SessionMeetProvisioning: "Thiết lập phòng họp",
  Course: "Khóa học",
  CourseModule: "Chương",
  Lesson: "Bài học",
  LessonResource: "Tài nguyên bài học",
  LessonVideo: "Video bài học",
  CoursePromotion: "Khuyến mãi",
  Coupon: "Mã giảm giá",
  Notification: "Thông báo",
  Vocabulary: "Từ vựng",
  Grammar: "Ngữ pháp",
  News: "Tin tức",
  Videos: "Video",
  Dictation: "Nghe chép",
};

export function isUserTarget(service: AuditService, row: AuditSummary) {
  return (
    service === "identity" &&
    row.entityType === "User" &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.entityId)
  );
}

export function auditTargetName(row: AuditSummary) {
  const type = entityLabels[row.entityType] ?? row.entityType;
  return row.entityName ? `${type} · ${row.entityName}` : type;
}

export function bankAuditPath(target?: { type: BankAuditType; id: string }) {
  const query = new URLSearchParams({ service: "assessment" });
  if (target) {
    query.set("entityType", target.type);
    query.set("entityId", target.id);
  }
  return `/admin/system/audit-log?${query}`;
}

export const auditActions: Record<string, string> = {
  Create: "Tạo mới",
  Update: "Cập nhật",
  Delete: "Xóa",
  Restore: "Khôi phục",
  Suspend: "Khóa tài khoản",
  Activate: "Mở khóa tài khoản",
  RevokeSessions: "Thu hồi phiên đăng nhập",
  ChangeRole: "Đổi vai trò",
  ChangeStatus: "Đổi trạng thái",
  Import: "Nhập dữ liệu",
  MarkRead: "Đánh dấu đã đọc",
  MarkAllRead: "Đánh dấu tất cả đã đọc",
};

export const bankAuditActions: Record<string, string> = {
  Create: auditActions.Create,
  Update: auditActions.Update,
  ChangeStatus: auditActions.ChangeStatus,
  DetachFromTest: "Tách khỏi đề thi",
  Delete: "Xóa",
  Restore: auditActions.Restore,
};

const classroomActions: Record<string, string> = {
  Created: "Tạo mới",
  Updated: "Cập nhật",
  Removed: "Xóa điểm danh",
  Generated: "Tạo từ lịch định kỳ",
  Cancelled: "Hủy buổi học",
  Completed: "Hoàn thành buổi học",
  BulkCancelled: "Hủy nhiều buổi",
  ScheduleUpdated: "Điều chỉnh theo lịch định kỳ",
  CancelledBySchedule: "Hủy theo lịch định kỳ",
  DefaultRoomChanged: "Đổi phòng mặc định",
};

export const actionName = (key: string) =>
  auditActions[key] ?? bankAuditActions[key] ?? classroomActions[key] ?? key;

const localTime = new Intl.DateTimeFormat("vi-VN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const auditDate = (iso: string) => new Date(/(Z|[+-]\d\d:\d\d)$/i.test(iso) ? iso : iso + "Z");

export function auditZone(iso: string) {
  const offset = -auditDate(iso).getTimezoneOffset();
  if (!Number.isFinite(offset)) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `UTC${offset < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}

export function auditTime(iso: string) {
  const date = auditDate(iso);
  return Number.isFinite(date.getTime()) ? localTime.format(date) : "Không rõ thời gian";
}

const labels: Record<string, string> = {
  AllowEmailRegistration: "Đăng ký bằng email",
  AllowTeacherApplications: "Nhận đơn giáo viên",
  TeacherInstructions: "Hướng dẫn đăng ký",
  ReviewedAt: "Thời điểm xét duyệt",
  ReviewedBy: "Người xét duyệt",
  ReviewNote: "Phản hồi",
  UserId: "Tài khoản",
  FullName: "Họ tên",
  Email: "Email",
  PhoneNumber: "Số điện thoại",
  PasswordHash: "Mật khẩu",
  AvatarUrl: "Ảnh đại diện",
  Level: "Trình độ",
  OriginalPrice: "Giá gốc",
  IsFreePreview: "Cho phép học thử",
  Capacity: "Sức chứa",
  MaxStudents: "Số học viên tối đa",
  StartDate: "Ngày bắt đầu",
  EndDate: "Ngày kết thúc",
  DefaultRoomId: "Phòng mặc định",
  AssignmentId: "Bài tập",
  AssignedAt: "Thời điểm phân công",
  UnassignedAt: "Thời điểm hủy phân công",
  WithdrawnAt: "Thời điểm rút khỏi lớp",
  PostId: "Bài đăng",
  IsPinned: "Đã ghim",
  AllowReplies: "Cho phép phản hồi",
  Kind: "Loại",
  MinimumOrderAmount: "Giá trị đơn tối thiểu",
  MaximumDiscountAmount: "Mức giảm tối đa",
  PerUserLimit: "Giới hạn mỗi người",
  CourseIds: "Khóa học",
  Role: "Vai trò",
  Status: "Trạng thái",
  DeletedAt: "Ngày xóa",
  TeacherId: "Giáo viên",
  StudentId: "Học viên",
  RoomId: "Phòng",
  Mode: "Hình thức",
  StartAt: "Bắt đầu",
  EndAt: "Kết thúc",
  StartTime: "Giờ bắt đầu",
  EndTime: "Giờ kết thúc",
  DaysOfWeek: "Ngày trong tuần",
  EffectiveFrom: "Hiệu lực từ",
  EffectiveTo: "Hiệu lực đến",
  ExcludeDates: "Ngày loại trừ",
  TimeZoneId: "Múi giờ",
  Version: "Phiên bản",
  Title: "Tiêu đề",
  Description: "Mô tả",
  Notes: "Ghi chú",
  CompletedAt: "Hoàn thành lúc",
  CancellationReason: "Lý do hủy",
  TeacherOverridden: "Đổi giáo viên riêng",
  TimeOverridden: "Đổi giờ riêng",
  RoomOverridden: "Đổi phòng riêng",
  ModeOverridden: "Đổi hình thức riêng",
  Name: "Tên",
  Price: "Giá",
  IsActive: "Đang hoạt động",
  Count: "Số bản ghi",
  Code: "Mã",
  ClassId: "Lớp",
  ClassSessionId: "Buổi học",
  CourseId: "Khóa học",
  ModuleId: "Chương",
  LessonId: "Bài học",
  SortOrder: "Thứ tự",
  OrderIndex: "Thứ tự",
  Part: "Phần thi",
  QuestionId: "Câu hỏi",
  QuestionNumber: "Số thứ tự câu",
  QuestionPreview: "Câu hỏi hoặc lời thoại",
  TestId: "Đề thi",
  PassageId: "Nhóm câu",
  PassageType: "Loại nhóm câu",
  Section: "Kỹ năng",
  Year: "Năm",
  Category: "Danh mục",
  TotalQuestions: "Tổng số câu",
  QuestionText: "Nội dung câu hỏi",
  Topic: "Chủ đề",
  OptionA: "Phương án A",
  OptionB: "Phương án B",
  OptionC: "Phương án C",
  OptionD: "Phương án D",
  CorrectAnswer: "Đáp án đúng",
  Explanation: "Giải thích",
  PreferAiExplanation: "Ưu tiên giải thích bằng AI",
  Transcript: "Lời thoại",
  TranscriptTranslation: "Bản dịch lời thoại",
  Content: "Nội dung",
  ContentTranslation: "Bản dịch nội dung",
  ImageUrl: "Hình ảnh",
  AudioUrl: "Âm thanh",
  QuestionsDeleted: "Số câu đã xóa cùng đề",
  QuestionsRetained: "Số câu giữ lại trong ngân hàng",
  PassagesDeleted: "Số nhóm đã xóa cùng đề",
  PassagesRetained: "Số nhóm giữ lại trong ngân hàng",
  RemovedPracticeSetLinks: "Số liên kết bộ luyện tập đã gỡ",
  PracticeSetId: "Bộ luyện tập",
  DifficultyLevel: "Độ khó",
  DurationMinutes: "Thời lượng (phút)",
  IsDeleted: "Đã xóa",
  PublishedAt: "Ngày xuất bản",
  DiscountValue: "Mức giảm",
  DiscountType: "Loại giảm giá",
  ExpiresAt: "Thời gian hết hạn",
  UsageLimit: "Giới hạn lượt dùng",
  ApplicableCourseIds: "Khóa học áp dụng",
  Attendance: "Điểm danh",
  Value: "Giá trị",
};

const status: Record<string, string> = {
  Pending: "Chờ duyệt",
  Approved: "Đã duyệt",
  Rejected: "Từ chối",
  Active: "Đang hoạt động",
  Suspended: "Bị khóa",
  Inactive: "Chưa kích hoạt",
  Archived: "Lưu trữ",
  Present: "Có mặt",
  Absent: "Vắng",
  Late: "Đi muộn",
  Excused: "Có phép",
  Draft: "Bản nháp",
  Scheduled: "Đã lên lịch",
  Completed: "Đã hoàn thành",
  Cancelled: "Đã hủy",
};

function fields(raw?: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      return parsed as Record<string, unknown>;
  } catch {
    // Older rows may contain plain text.
  }
  return { Value: raw };
}

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function relatedBankHistory(previous?: string | null, current?: string | null) {
  const before = fields(previous);
  const after = fields(current);
  const links: { entityType: BankAuditType; entityId: string; label: string }[] = [];
  for (const [field, entityType, label] of [
    ["TestId", "ToeicTest", "Đề thi"],
    ["PassageId", "ToeicPassage", "Nhóm câu"],
    ["QuestionId", "ToeicQuestion", "Câu hỏi"],
  ] as const) {
    const ids = new Set([before[field], after[field]]);
    for (const id of ids) {
      if (typeof id === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))
        links.push({ entityType, entityId: id, label });
    }
  }
  return links;
}

// Also mask older or unexpected bank payloads before rendering a comparison.
const privateBankFields = new Set(["AudioUrl", "ImageUrl", "CorrectAnswer", "Metadata", "Value"]);
const unsafeText =
  /<|:\/\/|www\.|\/\/|\b(?:bearer\s+|data:|token=|signature=|x-amz-|x-goog-|password=|cookie:)|[?&]\w+=/i;

function masked(key: string, value: unknown, bank: boolean) {
  return (
    value === "[changed]" ||
    (bank &&
      (privateBankFields.has(key) ||
        (typeof value === "string" && unsafeText.test(value)) ||
        (value != null && typeof value === "object")))
  );
}

function display(key: string, value: unknown, bank = false): string {
  if (value == null || value === "") return "—";
  if (value === "[changed]") return "Đã thay đổi (ẩn nội dung)";
  if (masked(key, value, bank)) return "Đã ẩn nội dung";
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (Array.isArray(value)) return value.map((v) => display(key, v, bank)).join(", ") || "—";
  if (key === "DaysOfWeek") {
    const day = typeof value === "number" ? value : weekdays.indexOf(String(value));
    if (day >= 0 && day <= 6) return day === 0 ? "Chủ nhật" : `Thứ ${day + 1}`;
  }
  if (key === "Mode") {
    if (value === 1 || value === "Online") return "Trực tuyến";
    if (value === 2 || value === "Offline") return "Tại lớp";
  }
  if (key === "Status" && typeof value === "number")
    return ["", "Đã lên lịch", "Đã hoàn thành", "Đã hủy"][value] ?? String(value);
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  if (key === "Role" && Object.hasOwn(ROLE_LABELS, text))
    return ROLE_LABELS[text as keyof typeof ROLE_LABELS];
  if (bank && key === "Status") return STATUS_LABELS[text] ?? text;
  if (bank && key === "Part") return text.replace(/^(?:Part)?([1-7])$/, "Part $1");
  if (bank && key === "DifficultyLevel") return DIFFICULTY_LABELS[text] ?? text;
  if (bank && key === "Section")
    return text === "Listening" ? "Nghe" : text === "Reading" ? "Đọc" : text;
  if (key.endsWith("At") && /^\d{4}-\d\d-\d\dT/.test(text)) return auditTime(text);
  return key === "Status" || key === "Attendance" ? (status[text] ?? text) : text;
}

export function changes(previous?: string | null, current?: string | null, bank = false) {
  const before = fields(previous);
  const after = fields(current);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => !bank || key !== "QuestionPreview")
    .filter((key) => before[key] != null || after[key] != null)
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((key) => ({
      key,
      label: labels[key] ?? key,
      hidden: masked(key, before[key], bank) || masked(key, after[key], bank),
      before: display(key, before[key], bank),
      after: display(key, after[key], bank),
    }));
}

// These identifiers are copied to both snapshots for context, even when unchanged.
export function bankContext(previous?: string | null, current?: string | null) {
  const before = fields(previous);
  const after = fields(current);
  const rows = [];
  for (const key of [
    "QuestionPreview",
    "Part",
    "QuestionNumber",
    "Section",
    "Topic",
    "DifficultyLevel",
    "Status",
    "TestId",
    "PassageId",
    "Version",
    "OrderIndex",
    "PreferAiExplanation",
  ]) {
    const value = after[key];
    if (key !== "QuestionPreview" && value !== before[key]) continue;
    if (key === "TestId" && value === null) {
      rows.push({ label: labels[key], value: "Ngân hàng độc lập" });
    } else if (value != null && !masked(key, value, true)) {
      rows.push({ label: labels[key], value: display(key, value, true) });
    }
  }
  return rows;
}

// Do not merge a live lookup into historical values, even when both versions match.
export function currentQuestionContext(question: CurrentQuestion) {
  const test = [...new Set([question.testCode, question.testTitle])]
    .filter((text) => text && !masked("Title", text, true))
    .join(" · ");
  const rows = [
    { label: labels.Part, value: display("Part", question.part, true) },
    { label: labels.Version, value: String(question.version) },
    { label: labels.TestId, value: test || question.testId || "Ngân hàng độc lập" },
  ];
  if (question.questionNumber != null)
    rows.splice(1, 0, { label: labels.QuestionNumber, value: String(question.questionNumber) });
  if (question.questionPreview && !masked("QuestionPreview", question.questionPreview, true))
    rows.unshift({ label: labels.QuestionPreview, value: question.questionPreview });
  if (question.passageId)
    rows.push({
      label: labels.PassageId,
      value:
        question.passageTitle && !masked("Title", question.passageTitle, true)
          ? question.passageTitle
          : question.passageId,
    });
  if (question.explanation && !masked("Explanation", question.explanation, true))
    rows.push({ label: "Giải thích hiện tại", value: question.explanation });
  return rows;
}
