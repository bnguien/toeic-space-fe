import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { loadAllPages } from "@/shared/utils/loadAllPages";
import { usersApi } from "../../api/users.api";
import { userKeys } from "../../api/users.query-keys";
import { useIsAdmin, useUserDetail } from "../../hooks/useManagedUsers";
import { Button } from "../ui";
import styles from "./audit.module.css";

interface Props {
  name: "actorId" | "entityId";
  label: string;
  defaultId: string;
  defaultName?: string;
  loadingName?: boolean;
}

const pageSize = 8;

function normalizeName(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
}

async function findAccounts(search: string, signal: AbortSignal) {
  // Identity searches name, email and phone together. Filter by the intended
  // field before paging suggestions or deciding that a match is unique.
  const email = search.includes("@");
  const needle = email ? search.toLowerCase() : normalizeName(search);
  const load = (deleted: boolean) =>
    loadAllPages(async (page) => {
      const result = await usersApi.list(
        { search, deleted, sort: "Name", page, pageSize: 100 },
        signal,
      );
      return {
        ...result,
        items: result.items.map(({ id, fullName, email, deletedAt }) => ({
          id,
          fullName,
          email,
          deletedAt,
        })),
      };
    });
  const [current, deleted] = await Promise.all([load(false), load(true)]);
  return [...current, ...deleted].filter((user) =>
    email
      ? user.email.toLowerCase().includes(needle)
      : normalizeName(user.fullName).includes(needle),
  );
}

export function AuditAccountFilter({ name, label, defaultId, defaultName, loadingName }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const admin = useIsAdmin();
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const initial = useUserDetail(
    !draft && defaultId && !defaultName && !loadingName ? defaultId : null,
  );
  const selectedId = draft?.id ?? defaultId;
  const text =
    draft?.text ??
    defaultName ??
    initial.data?.fullName ??
    (initial.isError ? "Không tìm thấy tên" : "");
  const term = selectedId ? "" : text.trim();
  const search = useDebouncedValue(term, 300);
  const ready = term !== "" && term === search;
  const results = useQuery({
    queryKey: [...userKeys.all, "audit-account-search", search],
    enabled: admin && ready,
    retry: false,
    queryFn: ({ signal }) => findAccounts(search, signal),
  });
  const matches = ready && !results.isError ? results.data : undefined;
  const pages = Math.ceil((matches?.length ?? 0) / pageSize);
  const currentPage = Math.min(page, Math.max(1, pages));
  // A unique match can be submitted directly. Never guess between namesakes.
  const id = selectedId || (matches?.length === 1 ? matches[0].id : "");
  useEffect(() => {
    input.current?.setCustomValidity(
      !term || id
        ? ""
        : matches?.length === 0
          ? "Không tìm thấy tài khoản phù hợp."
          : "Hãy chọn một tài khoản trong danh sách gợi ý.",
    );
  }, [term, id, matches?.length]);

  function goTo(next: number) {
    setPage(next);
    input.current?.focus();
  }

  return (
    <div
      className={styles.picker}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          input.current?.focus();
          setOpen(false);
        }
      }}
    >
      <label htmlFor={inputId}>{label}</label>
      <input type="hidden" name={name} value={id} />
      <input
        id={inputId}
        ref={input}
        type="search"
        value={text}
        title={text || undefined}
        autoComplete="off"
        maxLength={100}
        placeholder={selectedId && !text ? "Đang tải tên…" : "Tên hoặc email"}
        onFocus={(event) => {
          if (selectedId) event.currentTarget.select();
          setOpen(true);
        }}
        onInvalid={() => setOpen(true)}
        onChange={(event) => {
          setDraft({ id: "", text: event.target.value });
          setPage(1);
          setOpen(true);
        }}
      />
      {open && term && (
        <div className={styles.suggestions} role="group" aria-label={`Kết quả tìm ${label}`}>
          {!ready || results.isPending ? (
            <p role="status">Đang tìm tài khoản…</p>
          ) : results.isError ? (
            <div role="alert">
              Không thể tìm tài khoản.{" "}
              <Button size="sm" onClick={() => void results.refetch()}>
                Thử lại
              </Button>
            </div>
          ) : !matches?.length ? (
            <p role="status">Không tìm thấy tài khoản.</p>
          ) : (
            <>
              <p role="status">{matches.length} kết quả · Chọn tài khoản để lọc</p>
              {matches.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((user) => (
                <button
                  type="button"
                  key={user.id}
                  className={styles.suggestion}
                  onClick={() => {
                    setDraft({ id: user.id, text: user.fullName });
                    input.current?.focus();
                    setOpen(false);
                  }}
                >
                  <strong>
                    {user.fullName}
                    {user.deletedAt && " · Đã xóa"}
                  </strong>
                  {matches.some(
                    (other) => other.id !== user.id && other.fullName === user.fullName,
                  ) && <span>ID · {user.id.slice(0, 8)}</span>}
                </button>
              ))}
              {pages > 1 && (
                <div className={styles.pickerPages}>
                  <Button
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => goTo(currentPage - 1)}
                  >
                    Trước
                  </Button>
                  <span>
                    {currentPage} / {pages}
                  </span>
                  <Button
                    size="sm"
                    disabled={currentPage >= pages}
                    onClick={() => goTo(currentPage + 1)}
                  >
                    Sau
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
