import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { sessionsApi, type SessionView } from "@/modules/admin";
import { loadAllPages } from "@/shared/utils/loadAllPages";

const DAY = 86_400_000;
const label = new Intl.DateTimeFormat("vi-VN", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export const sessionLabel = (session: SessionView) =>
  `${label.format(new Date(session.startAt))} · ${session.title}`;

/** Sessions of a class from 11 months ago to 30 days ahead, newest first, and the one to open first. */
export function useClassAttendanceSessions(classId: string | null) {
  const [now] = useState(() => Date.now());
  const query = useQuery({
    queryKey: ["teacher", "class-sessions", classId, "attendance"],
    queryFn: ({ signal }) =>
      loadAllPages((page) =>
        sessionsApi.list(
          {
            classId: classId!,
            // The API accepts at most 366 days.
            from: new Date(now - 335 * DAY).toISOString(),
            to: new Date(now + 30 * DAY).toISOString(),
            page,
            pageSize: 100,
          },
          signal,
        ),
      ),
    enabled: Boolean(classId),
    retry: false,
  });
  const sessions = [...(query.data ?? [])].sort(
    (a, b) => Date.parse(b.startAt) - Date.parse(a.startAt),
  );
  const held = sessions.filter((item) => item.status !== "Cancelled");
  // The latest session that has started, else the next one.
  const initial = held.find((item) => Date.parse(item.startAt) <= now) ?? held.at(-1);
  return { query, sessions, held, initial };
}
