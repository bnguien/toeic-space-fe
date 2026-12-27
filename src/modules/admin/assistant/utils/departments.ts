import {
  BadgePercent,
  CalendarPlus,
  ChartColumn,
  FileQuestion,
  GraduationCap,
  UserRoundPlus,
} from "lucide-react";

import type { AssistantSuggestion } from "@/shared/components/Assistant";

import type { DepartmentKey } from "../types/assistant.types";

const DEPARTMENT_LABELS: Record<DepartmentKey, string> = {
  assessment: "Đề thi & câu hỏi",
  growth: "Học viên",
  classroom: "Lớp học",
  content: "Khoá học",
  marketing: "Marketing",
  analytics: "Phân tích",
  commerce: "Đơn hàng & doanh thu",
  actions: "Thao tác",
};

/** "toeic_main.commerce" → "Đơn hàng & doanh thu"; null when the department is unknown. */
export function departmentLabel(capability: string): string | null {
  const key = capability.split(".").pop()?.trim().toLowerCase() ?? "";
  return (DEPARTMENT_LABELS as Record<string, string>)[key] ?? null;
}

/** Sentences offered on an empty conversation: figures first, then things to do. */
export const SUGGESTIONS: AssistantSuggestion[] = [
  { icon: ChartColumn, text: "Doanh thu tháng này theo ngày" },
  { icon: GraduationCap, text: "Hôm nay có những buổi học nào?" },
  { icon: UserRoundPlus, text: "Học viên mới 7 ngày qua" },
  { icon: FileQuestion, text: "Part nào trong ngân hàng câu hỏi đang thiếu?" },
  { icon: CalendarPlus, text: "Xếp lịch học hằng tuần cho một lớp" },
  { icon: BadgePercent, text: "Tạo mã giảm giá 20%, 50 lượt" },
];
