import type { TeacherClassStatus } from "./teacher.types";

/** Item of GET /classroom/api/v1/teachers/me/class-summaries. Dates are ISO UTC. */
export interface TeacherClassSummary {
  classId: string;
  code: string;
  name: string;
  description: string | null;
  status: TeacherClassStatus;
  startDate: string | null;
  endDate: string | null;
  studentCount: number;
  sessionsPlanned: number;
  sessionsTaught: number;
  nextSessionAt: string | null;
  assignmentsPublished: number;
  assignmentsOpen: number;
}

/** GET /classroom/api/v1/teachers/me/teaching-stats. */
export interface TeachingStats {
  from: string | null;
  to: string | null;
  classCount: number;
  studentCount: number;
  sessions: { planned: number; taught: number; upcoming: number; cancelled: number };
  minutesTaught: number;
  attendance: { present: number; late: number; absent: number; excused: number; recorded: number };
  assignments: { given: number; due: number };
}

export type StatsPeriod = "week" | "month" | "all";
