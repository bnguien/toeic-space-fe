import { ArrowLeft, Play } from "lucide-react";
import { Link } from "react-router-dom";
import teamMascot from "@/assets/mascot/oy2-teamwork.png";
import type { StudentClassOverview } from "../hooks/useStudentClassOverview";
import type { StudentClass } from "../types/student-class.types";
import styles from "./StudentClassDetail.module.css";

/** Full-width class banner: way back, name, teacher, weekly times and the next thing to do. */
export function StudentClassHero({
  classroom,
  teacher,
  backTo,
  overview,
}: {
  classroom?: StudentClass;
  teacher?: string;
  backTo: string;
  overview?: StudentClassOverview;
}) {
  const task = overview?.todo.at(0);
  const next = overview?.next;
  const action =
    classroom && task
      ? { to: `/my-classes/${classroom.id}/assignments/${task.id}`, label: "Học bài tiếp theo" }
      : classroom && next
        ? {
            to: `/my-classes/${classroom.id}?tab=learn&session=${encodeURIComponent(next.sessionId)}`,
            label: "Xem buổi học tiếp theo",
          }
        : null;
  return (
    <header className={styles.hero}>
      <div className={styles.heroInner}>
        <span className={styles.heroRing} aria-hidden="true" />
        <div className={styles.heroText}>
          <nav className={styles.crumbs} aria-label="Đường dẫn trang">
            <Link to={backTo}>
              <ArrowLeft size={15} aria-hidden="true" /> Lớp học của tôi
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Chi tiết lớp</span>
            {classroom && <span className={styles.code}>{classroom.code}</span>}
          </nav>
          <h1>{classroom?.name ?? "Chi tiết lớp học"}</h1>
          {classroom && (
            <p className={styles.heroFacts}>
              <span>
                Giáo viên: <strong>{teacher}</strong>
              </span>
              {overview?.schedules.map((item) => (
                <span key={item}>{item}</span>
              ))}
              {overview && overview.totalSessions > 0 && (
                <span className={styles.heroProgress}>
                  {overview.doneSessions}/{overview.totalSessions} buổi đã học
                </span>
              )}
            </p>
          )}
        </div>
        {action && (
          <Link className={styles.gold} to={action.to}>
            <Play size={15} fill="currentColor" aria-hidden="true" /> {action.label}
          </Link>
        )}
      </div>
      <span className={styles.heroMoon} aria-hidden="true" />
      <img className={styles.heroMascot} src={teamMascot} alt="" width={110} height={110} />
    </header>
  );
}
