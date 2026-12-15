import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Receipt,
  UserCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useCurrentUser, type AuthUser } from "@/modules/auth";
import { badge, centers, destination, validId, type NotificationDto } from "./model";
import { countQuery, detailQuery, listQuery, message, useRead } from "./data";
import s from "./Notifications.module.css";

const icons = new Map([
  ["ActiveAccountCreated", <UserCheck size={19} />],
  ["ExamAttemptScored", <ClipboardCheck size={19} />],
  ["PaymentSucceeded", <Receipt size={19} />],
  ["ClassEnrolled", <GraduationCap size={19} />],
  ["ScheduleChanged", <CalendarDays size={19} />],
  ["CourseEnrolled", <BookOpen size={19} />],
  ["MaterialPublished", <FileText size={19} />],
]);
const format = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });
function relative(date: Date) {
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  if (!Number.isFinite(seconds)) return "";
  if (Math.abs(seconds) < 60) return "Vừa xong";
  if (Math.abs(seconds) < 3600) return format.format(Math.trunc(seconds / 60), "minute");
  if (Math.abs(seconds) < 86400) return format.format(Math.trunc(seconds / 3600), "hour");
  return format.format(Math.trunc(seconds / 86400), "day");
}
function Content({ item, full = false }: { item: NotificationDto; full?: boolean }) {
  const date = new Date(item.createdAt);
  return (
    <>
      <span className={s.icon}>{icons.get(item.type) ?? <Bell size={19} />}</span>
      <span className={s.copy}>
        <strong>{item.title}</strong>
        <span>{item.body}</span>
        <time dateTime={item.createdAt} title={date.toLocaleString("vi-VN")}>
          {full ? date.toLocaleString("vi-VN") : relative(date)}
        </time>
      </span>
      {!item.isRead && <span className={s.dot} aria-label="Chưa đọc" />}
    </>
  );
}
function Status({ error, retry }: { error: unknown; retry: () => void }) {
  return error ? (
    <div className={s.state} role="alert">
      {message(error)} <button onClick={retry}>Thử lại</button>
    </div>
  ) : (
    <div className={s.state} role="status" aria-label="Đang tải thông báo">
      <div className={s.skeleton} />
    </div>
  );
}
type Props = { user: AuthUser; close?: () => void };
function Feed({ user, close }: Props) {
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const { busy, mark } = useRead(user.id);
  const navigate = useNavigate();
  const center = centers[user.role];
  const query = useQuery(listQuery(user.id, page, close ? 10 : 20, unread));
  const data = query.data;
  const items = [...new Map(data?.items.map((n) => [n.id, n])).values()];
  function open(n: NotificationDto) {
    const go = () => {
      close?.();
      void navigate(destination(n, user.role) ?? center + "/" + encodeURIComponent(n.id));
    };
    if (n.isRead) go();
    else mark(n.id, go);
  }
  return (
    <>
      <div className={s.bar}>
        <h2>Thông báo</h2>
        <button disabled={busy || !data?.totalCount} onClick={() => mark(null, () => setPage(1))}>
          <CheckCheck size={16} />
          Đánh dấu tất cả đã đọc
        </button>
      </div>
      <div className={s.tabs}>
        {[false, true].map((value) => (
          <button
            key={String(value)}
            aria-pressed={unread === value}
            onClick={() => {
              setUnread(value);
              setPage(1);
            }}
          >
            {value ? "Chưa đọc" : "Tất cả"}
          </button>
        ))}
      </div>
      <div className={s.list}>
        {query.isError || !data ? (
          <Status error={query.error} retry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <div className={s.state}>
            {page > 1
              ? "Trang này không còn thông báo."
              : unread
                ? "Bạn đã đọc hết thông báo."
                : "Bạn chưa có thông báo."}
          </div>
        ) : (
          items.map((n) => (
            <div key={n.id} className={s.row} data-unread={!n.isRead}>
              <button className={s.open} disabled={busy && !n.isRead} onClick={() => open(n)}>
                <Content item={n} />
              </button>
              {!close && (
                <div className={s.tools}>
                  {!n.isRead && (
                    <button
                      disabled={busy}
                      onClick={() => mark(n.id)}
                      title="Đánh dấu đã đọc"
                      aria-label="Đánh dấu đã đọc"
                    >
                      <Check size={18} />
                    </button>
                  )}
                  <Link
                    to={center + "/" + encodeURIComponent(n.id)}
                    aria-label="Chi tiết thông báo"
                    title="Chi tiết thông báo"
                  >
                    <ChevronRight size={18} />
                  </Link>
                </div>
              )}
            </div>
          ))
        )}
      </div>
      {close ? (
        <Link className={s.footer} to={center} onClick={close}>
          Xem tất cả thông báo
        </Link>
      ) : data && (page > 1 || data.hasNextPage) ? (
        <div className={s.footer}>
          <button
            disabled={page === 1 || busy}
            aria-label="Trang trước"
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          Trang {page} / {Math.max(page, data.totalPages)}
          <button
            disabled={!data.hasNextPage || busy}
            aria-label="Trang sau"
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      ) : null}
    </>
  );
}
function Detail({ user, id }: Props & { id: string }) {
  const query = useQuery({ ...detailQuery(user.id, id), enabled: validId(id) });
  const { busy, mark } = useRead(user.id);
  const n = query.data;
  const target = n && destination(n, user.role);
  const navigate = useNavigate();
  return (
    <>
      <div className={s.bar}>
        <Link to={centers[user.role]}>
          <ChevronLeft size={18} />
          Thông báo
        </Link>
      </div>
      {!validId(id) ? (
        <p className={s.state}>Không tìm thấy thông báo.</p>
      ) : !n || query.isError ? (
        <Status error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <article className={s.open}>
            <Content item={n} full />
          </article>
          <div className={s.footer}>
            {!n.isRead && (
              <button disabled={busy} onClick={() => mark(id)}>
                Đánh dấu đã đọc
              </button>
            )}
            {target && (
              <button
                disabled={busy}
                onClick={() =>
                  n.isRead ? void navigate(target) : mark(id, () => void navigate(target))
                }
              >
                Xem nội dung <ChevronRight size={16} />
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
export function NotificationCenter() {
  const user = useCurrentUser();
  const { notificationId } = useParams();
  return user ? (
    <section key={user.id} className={s.page} data-role={user.role}>
      <div className={s.panel}>
        {notificationId ? <Detail user={user} id={notificationId} /> : <Feed user={user} />}
      </div>
    </section>
  ) : null;
}
export function NotificationBell() {
  const user = useCurrentUser();
  const location = useLocation();
  return user ? <Trigger key={user.id + location.key} user={user} /> : null;
}
function Trigger({ user }: Props) {
  const { data } = useQuery(countQuery(user.id));
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const label = badge(data?.count ?? 0);
  return (
    <div ref={root} className={s.root}>
      <button
        ref={button}
        type="button"
        className={s.bell}
        aria-label={label ? "Thông báo, " + label + " chưa đọc" : "Thông báo"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Bell size={19} />
        {label && <span>{label}</span>}
      </button>
      {open && (
        <section className={s.popup} aria-label="Thông báo">
          <Feed user={user} close={() => setOpen(false)} />
        </section>
      )}
    </div>
  );
}
