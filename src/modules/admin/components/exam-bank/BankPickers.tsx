import { useState } from "react";
import { toPlainText } from "@/shared/components/RichText";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useExamDetail, useExams, usePassageDetail, usePassages } from "../../hooks/useExamBank";
import type { Passage, Question } from "../../types/exam-bank.types";
import { apiErrorMessage } from "../../utils/apiError";
import form from "../adminForm.module.css";
import { Button } from "../ui";
import { Field } from "./BankEditor";
import styles from "./BankEditor.module.css";
import { STATUS_LABELS } from "./bank.constants";

function usePickerSearch() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebouncedValue(search.trim(), 300);
  return {
    page,
    setPage,
    search,
    changeSearch: (text: string) => {
      setSearch(text);
      setPage(1);
    },
    filters: { Search: term || undefined, Page: page, PageSize: 15 },
    waiting: term !== search.trim(),
  };
}

interface PickerProps {
  label: string;
  search: ReturnType<typeof usePickerSearch>;
  pages: number;
  items: { id: string; label: string }[];
  loading: boolean;
  error: unknown;
  retry: () => void;
  onPick: (id: string) => void;
}

function Picker({ label, search, pages, items, loading, error, retry, onPick }: PickerProps) {
  const { page, setPage } = search;
  const busy = loading || search.waiting;
  return (
    <div className={styles.choice}>
      <div className={styles.search}>
        <Field label={`Tìm ${label}`}>
          <input
            className={form.control}
            type="search"
            maxLength={200}
            value={search.search}
            onChange={(event) => search.changeSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </Field>
        <Field label={`Chọn ${label}`}>
          <select
            className={form.control}
            value=""
            disabled={busy || !!error || !items.length}
            onChange={(event) => onPick(event.target.value)}
          >
            <option value="" disabled>
              {busy ? "Đang tải…" : items.length ? "Chọn từ danh sách" : "Không có kết quả"}
            </option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {!!error && (
        <p className={form.error} role="alert">
          {apiErrorMessage(error)}{" "}
          <Button size="sm" onClick={retry}>
            Thử lại
          </Button>
        </p>
      )}
      {(page > 1 || pages > 1) && (
        <div className={styles.actions}>
          <Button size="sm" disabled={busy || page === 1} onClick={() => setPage(page - 1)}>
            Trước
          </Button>
          <span className={form.hint}>
            Trang {page} / {pages || "…"}
          </span>
          <Button size="sm" disabled={busy || page >= pages} onClick={() => setPage(page + 1)}>
            Sau
          </Button>
        </div>
      )}
    </div>
  );
}

export function ExamPicker({
  id,
  onChange,
  locked,
}: {
  id: string | null;
  onChange: (id: string | null) => void;
  locked?: boolean;
}) {
  const search = usePickerSearch();
  const exams = useExams(search.filters, !locked);
  const selected = useExamDetail(id);
  return (
    <section className={form.section}>
      <div className={styles.actions}>
        <strong className={form.sectionTitle}>
          {!id
            ? "Ngân hàng độc lập"
            : selected.data
              ? `${selected.data.code} · ${selected.data.title}`
              : selected.isError
                ? apiErrorMessage(selected.error)
                : "Đang tải đề…"}
        </strong>
        {selected.isError && (
          <Button size="sm" onClick={() => void selected.refetch()}>
            Tải lại đề
          </Button>
        )}
        {id && !locked && (
          <Button size="sm" onClick={() => onChange(null)}>
            Bỏ chọn đề
          </Button>
        )}
      </div>
      {!locked && (
        <Picker
          label="đề thi"
          search={search}
          pages={exams.data?.totalPages ?? 0}
          items={(exams.data?.items ?? []).map((exam) => ({
            id: exam.id,
            label: `${exam.code} · ${exam.title} · ${STATUS_LABELS[exam.status]}`,
          }))}
          loading={exams.isPending || exams.isPlaceholderData}
          error={exams.error}
          retry={() => void exams.refetch()}
          onPick={onChange}
        />
      )}
      {selected.data?.status === "Active" && (
        <p className={form.hint}>Đề đã xuất bản. Đưa đề về nháp trước khi thay đổi cấu trúc.</p>
      )}
    </section>
  );
}

export function PassagePicker({
  id,
  testId,
  part,
  onChange,
  locked,
}: {
  id: string | null;
  testId: string | null;
  part: Question["part"];
  onChange: (id: string) => void;
  locked?: boolean;
}) {
  const search = usePickerSearch();
  const passages = usePassages(
    {
      ...search.filters,
      Part: part,
      TestId: testId ?? undefined,
      BankOnly: testId ? undefined : "true",
    },
    !locked,
  );
  const selected = usePassageDetail(id);
  const summary = (item: Pick<Passage, "title" | "content" | "transcript" | "id" | "orderIndex">) =>
    `#${item.orderIndex} · ${toPlainText(item.title || item.content || item.transcript).slice(0, 110) || "Nhóm câu"} · ${item.id.slice(0, 8)}`;
  return (
    <section className={form.section}>
      <h3 className={form.sectionTitle}>Nhóm câu (Passage) *</h3>
      {id && (
        <p className={styles.summary}>
          {selected.data
            ? summary(selected.data)
            : selected.isError
              ? apiErrorMessage(selected.error)
              : "Đang tải nhóm…"}
        </p>
      )}
      {selected.isError && (
        <Button size="sm" onClick={() => void selected.refetch()}>
          Tải lại nhóm
        </Button>
      )}
      {locked ? null : (
        <Picker
          label="nhóm câu"
          search={search}
          pages={passages.data?.totalPages ?? 0}
          items={(passages.data?.items ?? []).map((item) => ({
            id: item.id,
            label: summary(item),
          }))}
          loading={passages.isPending}
          error={passages.error}
          retry={() => void passages.refetch()}
          onPick={onChange}
        />
      )}
      {!locked && (
        <p className={form.hint}>
          Chỉ hiện nhóm cùng Part và cùng đề. Nếu chưa có, hãy tạo trong mục Nhóm câu.
        </p>
      )}
    </section>
  );
}
