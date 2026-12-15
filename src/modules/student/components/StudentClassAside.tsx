import { ArrowRight, CalendarClock, MapPin, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDueAt } from "@/modules/assignments";
import type { StudentClassOverview } from "../hooks/useStudentClassOverview";
import type { StudentSessionWorkspace } from "../types/student-workspace.types";
import type { StudentClass } from "../types/student-class.types";
import styles from "./StudentClassDetail.module.css";

const TODO_SHOWN = 3;
const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });
const date = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
});

function when(session: StudentSessionWorkspace, now: number) {
  const start = new Date(session.startAt);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const today = start.toDateString() === new Date(now).toDateString();
  const label = today
    ? "Hôm nay"
    : start.toDateString() === tomorrow.toDateString()
      ? "Ngày mai"
      : null;
  return {
    tag:
      start.getTime() <= now ? "Đang diễn ra" : today && start.getHours() >= 18 ? "Tối nay" : label,
    text: `${label ?? date.format(start)}, ${time.format(start)} – ${time.format(new Date(session.endAt))}`,
  };
}

/** Side column of a class: next session, open work and progress. A part without data is left out. */
export function StudentClassAside({
  classroom,
  overview,
}: {
  classroom: StudentClass;
  overview: StudentClassOverview;
}) {
  const { next, now, todo, totalSessions, doneSessions, work, workspace, assignments } = overview;
  const base = `/my-classes/${classroom.id}`;
  const percent = totalSessions ? Math.round((doneSessions / totalSessions) * 100) : 0;
  const moment = next && when(next, now);
  if (!workspace.data && !assignments.data) return null;
  return (
    <aside className={styles.aside} aria-label="Tổng quan lớp học">
      {workspace.data && (
        <section>
          <div className={styles.asideHead}>
            <h2 data-strong>
              <CalendarClock size={16} aria-hidden="true" /> Buổi học tiếp theo
            </h2>
            {moment?.tag && <span className={styles.when}>{moment.tag}</span>}
          </div>
          {next && moment ? (
            <>
              <strong className={styles.nextTitle}>{next.title}</strong>
              <p className={styles.nextTime}>{moment.text}</p>
              <p className={styles.nextPlace}>
                {next.mode === "Online"
                  ? "Phòng học trực tuyến Google Meet"
                  : `Học trực tiếp · ${next.roomName ?? workspace.data.defaultRoomName ?? "Chưa có phòng"}`}
              </p>
              <Link
                className={styles.gold}
                data-block
                to={`${base}?tab=learn&session=${encodeURIComponent(next.sessionId)}`}
              >
                {next.mode === "Online" ? (
                  <>
                    <Video size={17} aria-hidden="true" /> Vào phòng học trực tuyến
                  </>
                ) : (
                  <>
                    <MapPin size={17} aria-hidden="true" /> Xem buổi học
                  </>
                )}
              </Link>
            </>
          ) : (
            <p className={styles.nextPlace}>Chưa có buổi học nào sắp tới.</p>
          )}
        </section>
      )}

      {assignments.data && (
        <section>
          <div className={styles.asideHead}>
            <h2>Việc cần hoàn thành</h2>
            {todo.length > 0 && <Link to={`${base}?tab=assignments`}>{todo.length} mục</Link>}
          </div>
          {todo.length ? (
            <ul className={styles.todo}>
              {todo.slice(0, TODO_SHOWN).map((item) => (
                <li key={item.id}>
                  <Link to={`${base}/assignments/${item.id}`}>
                    <i aria-hidden="true" />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{formatDueAt(item.dueAt)}</small>
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.nextPlace}>Bạn không còn bài tập nào cần nộp.</p>
          )}
        </section>
      )}

      {totalSessions > 0 && (
        <section>
          <div className={styles.asideHead}>
            <h2>Tiến độ khóa học</h2>
            <b>{percent}%</b>
          </div>
          <div
            className={styles.track}
            role="progressbar"
            aria-label="Số buổi đã học"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className={styles.progressFacts}>
            <span>
              {doneSessions}/{totalSessions} buổi học
            </span>
            {work && work.assigned > 0 && (
              <span>
                {work.completed}/{work.assigned} bài tập
              </span>
            )}
          </p>
          <Link className={styles.more} to={`${base}?tab=results`}>
            Xem bảng điểm & nhận xét chi tiết <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      )}

      {classroom.description && (
        <section>
          <div className={styles.asideHead}>
            <h2>Về lớp học</h2>
          </div>
          <p className={styles.about}>{classroom.description}</p>
        </section>
      )}
    </aside>
  );
}
