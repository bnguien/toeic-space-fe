import { useEffect, useState } from "react";
import { useMyAssignments } from "@/modules/assignments";
import type { StudentClassSchedule } from "../types/student-workspace.types";
import { cellStatuses, isDone, sortWork } from "../utils/studentWork";
import { useStudentClassResults } from "./useStudentResults";
import { useClassroomWorkspace } from "./useStudentWorkspace";

const dayLabels: Record<string, string> = {
  Monday: "Thứ 2",
  Tuesday: "Thứ 3",
  Wednesday: "Thứ 4",
  Thursday: "Thứ 5",
  Friday: "Thứ 6",
  Saturday: "Thứ 7",
  Sunday: "Chủ nhật",
};

const scheduleText = (item: StudentClassSchedule) =>
  `${item.daysOfWeek.map((day) => dayLabels[day] ?? day).join(" & ")} · ${item.startTime.slice(0, 5)} – ${item.endTime.slice(0, 5)}`;

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** What the class header and side column show; same cached queries as the sections below them. */
export function useStudentClassOverview(classId: string) {
  const now = useNow();
  const workspace = useClassroomWorkspace(classId);
  const assignments = useMyAssignments(classId);
  const results = useStudentClassResults(classId);

  const sessions = (workspace.data?.sessions ?? []).filter((item) => item.status !== "Cancelled");
  const upcoming = sessions
    .filter((item) => item.status === "Scheduled" && Date.parse(item.endAt) > now)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const statuses = cellStatuses(results.data);
  const todo = sortWork(assignments.data ?? [], statuses).filter(
    (item) => item.availability === "Open" && !isDone(item, statuses.get(item.id)),
  );
  return {
    now,
    workspace,
    assignments,
    schedules: (workspace.data?.schedules ?? [])
      .filter((item) => Date.parse(`${item.effectiveTo.slice(0, 10)}T23:59:59`) >= now)
      .map(scheduleText),
    upcoming,
    /** The running session, otherwise the next one. */
    next: upcoming.at(0),
    totalSessions: sessions.length,
    doneSessions: sessions.filter((item) => item.status === "Completed").length,
    todo,
    work: results.data?.summary,
  };
}

export type StudentClassOverview = ReturnType<typeof useStudentClassOverview>;
