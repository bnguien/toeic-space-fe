/**
 * Lịch giảng dạy: month calendar of every taught session (filter by class); right = teaching stats.
 * A session opens in its class, at its attendance and detail. URL: ?month=YYYY-MM&class=<id>;
 * ?session=<id> (notices) goes to that tab too, or opens a dialog when the class is not the teacher's own.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { sessionsApi } from "@/modules/admin";
import { useCurrentUser } from "@/modules/auth";
import { MonthCalendar, SpaceGrid, spaceStyles as styles } from "@/shared/components/Space";
import { StatsPanel } from "../components/space/StatsPanel";
import { useSessionActions } from "../components/space/useSessionActions";
import { TeacherSessionDetail } from "../components/TeacherSessionDetail";
import { useTeacherClasses } from "../hooks/useTeacherClasses";
import { useFullGradebook } from "../hooks/useGradebook";
import { useMonthSessions } from "../hooks/useTeacherSpace";
import type { StatsPeriod } from "../types/teacher-space.types";

const monthOf = (value: string | null) => {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return new Date();
  const [year, month] = value.split("-").map(Number);
  return new Date(year, month - 1, 1);
};
const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
const sessionPath = (classId: string, sessionId: string) =>
  `/teacher/classes?${new URLSearchParams({ class: classId, view: "attendance", session: sessionId })}`;

export function TeacherSchedulePage() {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const month = monthOf(params.get("month"));
  const sessionId = params.get("session");
  const classFilter = params.get("class");
  const [period, setPeriod] = useState<StatsPeriod>("week");
  const update = (next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next))
      if (value) merged.set(key, value);
      else merged.delete(key);
    setParams(merged, { replace: true });
  };

  const classes = useTeacherClasses(1, 100);
  const classList = useMemo(() => classes.data?.items ?? [], [classes.data]);
  const classNames = useMemo(
    () => new Map(classList.map((item) => [item.id, item.name])),
    [classList],
  );
  const sessions = useMonthSessions(month, classFilter);
  const requested = useQuery({
    queryKey: ["teacher", "session", sessionId],
    queryFn: ({ signal }) => sessionsApi.get(sessionId!, signal),
    enabled: Boolean(sessionId),
    retry: false,
  });
  const gradebook = useFullGradebook(classFilter);
  const actions = useSessionActions({
    canManage: (item) => classList.find(({ id }) => id === item.classId)?.status === "Active",
  });

  const open = (id: string) => {
    const session = sessions.data?.find((item) => item.id === id);
    if (session && classNames.has(session.classId)) navigate(sessionPath(session.classId, id));
    else update({ session: id });
  };
  if (requested.data && classNames.has(requested.data.classId))
    return <Navigate replace to={sessionPath(requested.data.classId, requested.data.id)} />;
  const closeSession = () => update({ session: null });

  return (
    <>
      <SpaceGrid
        flush
        title="Lịch giảng dạy"
        body={
          sessions.isError ? (
            <p className={styles.status}>Không tải được lịch dạy.</p>
          ) : (
            <MonthCalendar
              month={month}
              items={(sessions.data ?? []).map((item) => ({
                id: item.id,
                startAt: item.startAt,
                status: item.status,
                label: classNames.get(item.classId) ?? item.title,
              }))}
              onMonth={(next) => update({ month: monthKey(next) })}
              onPickItem={open}
              filter={
                <select
                  className={styles.calFilter}
                  aria-label="Lọc theo lớp"
                  value={classFilter ?? ""}
                  onChange={(event) => update({ class: event.target.value || null })}
                >
                  <option value="">Tất cả lớp</option>
                  {classList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              }
            />
          )
        }
        side={
          <StatsPanel
            classId={classFilter}
            gradebook={classFilter ? gradebook.data : undefined}
            period={period}
            onPeriod={setPeriod}
          />
        }
      />
      {sessionId && !classes.isPending && !requested.isPending && (
        <TeacherSessionDetail
          key={sessionId}
          sessionId={sessionId}
          teacherId={user?.id}
          teacherName={user?.fullName}
          now={actions.now}
          onClose={closeSession}
          onCancel={(item) => {
            closeSession();
            actions.startCancel(item);
          }}
          onComplete={(item) => {
            closeSession();
            actions.startComplete(item);
          }}
        />
      )}
      {actions.dialogs}
    </>
  );
}
