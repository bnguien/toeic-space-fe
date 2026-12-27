import { useCallback, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { QuestionMedia } from "@/shared/components/QuestionContent";
import { RichText, toPlainText } from "@/shared/components/RichText";
import { examBankApi } from "../api/exam-bank.api";
import { BankActions } from "../components/exam-bank/BankActions";
import { BankStatus } from "../components/exam-bank/BankControls";
import styles from "../components/exam-bank/BankEditor.module.css";
import { PassageFormModal } from "../components/exam-bank/PassageFormModal";
import { QuestionFormModal } from "../components/exam-bank/QuestionFormModal";
import { PASSAGE_PARTS, partNumber } from "../components/exam-bank/bank.constants";
import { questionSummary } from "../components/exam-bank/questionTable";
import {
  AdminPage,
  Button,
  ButtonLink,
  DataTable,
  DataToolbar,
  Drawer,
  DrawerSection,
  useListParams,
  type Column,
} from "../components/ui";
import {
  bankKeys,
  useBankPage,
  useExamDetail,
  usePassageDetail,
  usePassages,
} from "../hooks/useExamBank";
import type { Passage, PassageItem } from "../types/exam-bank.types";
import { apiErrorMessage } from "../utils/apiError";

const PAGE_SIZE = 20;

const columns: Column<PassageItem>[] = [
  {
    key: "title",
    header: "Nhóm câu",
    locked: true,
    render: (item) => (
      <div className={styles.summary}>
        {toPlainText(item.title || item.content || item.transcript) ||
          `Nhóm ${item.id.slice(0, 8)}`}
      </div>
    ),
  },
  { key: "part", header: "Part", render: (item) => partNumber(item.part) },
  { key: "type", header: "Loại", render: (item) => item.passageType ?? "—" },
  { key: "order", header: "Thứ tự", render: (item) => item.orderIndex },
  { key: "questions", header: "Câu hỏi", render: (item) => item.questionCount },
  { key: "source", header: "Nguồn", render: (item) => (item.testId ? "Đề thi" : "Độc lập") },
];

export function AdminPassagesPage() {
  const list = useListParams();
  const [creating, setCreating] = useState(false);
  const { set } = list;
  const onSearch = useCallback((text: string) => set("search", text), [set]);
  const testId = list.get("testId");
  const exam = useExamDetail(testId);
  const part = list.get("part");
  const id = list.get("passage");
  const query = usePassages({
    Page: list.page,
    PageSize: PAGE_SIZE,
    TestId: testId || undefined,
    BankOnly: testId ? undefined : list.get("bankOnly") || undefined,
    Part: part || undefined,
    Search: list.get("search") || undefined,
  });
  useBankPage(list.page, query.data?.totalPages, list.set);
  return (
    <AdminPage
      theme="rose"
      eyebrow="Ngân hàng đề"
      title="Nhóm câu (Passage)"
      actions={
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
          Tạo nhóm câu
        </Button>
      }
    >
      {testId && (
        <div className={styles.actions}>
          <ButtonLink to={`/admin/exams/list?exam=${encodeURIComponent(testId)}`}>
            {exam.data?.title ?? "Xem đề"}
          </ButtonLink>
          <Button onClick={() => set("testId", "")}>Bỏ lọc theo đề</Button>
        </div>
      )}
      <DataToolbar
        search={list.get("search")}
        onSearch={onSearch}
        placeholder="Tìm tiêu đề, nội dung, transcript"
        filters={[
          {
            key: "part",
            label: "Part",
            value: part,
            options: [
              { value: "", label: "Mọi Part" },
              ...PASSAGE_PARTS.map((value) => ({ value, label: `Part ${partNumber(value)}` })),
            ],
          },
          ...(!testId
            ? [
                {
                  key: "bankOnly",
                  label: "Nguồn",
                  value: list.get("bankOnly"),
                  options: [
                    { value: "", label: "Mọi nguồn" },
                    { value: "true", label: "Độc lập" },
                    { value: "false", label: "Thuộc đề thi" },
                  ],
                },
              ]
            : []),
        ]}
        onFilterChange={set}
        onClearFilters={() => list.clear()}
        actions={[
          {
            key: "refresh",
            label: "Làm mới",
            icon: <RefreshCw size={16} />,
            onSelect: () => void query.refetch(),
          },
        ]}
      />
      <DataTable
        id="passages"
        label="Danh sách nhóm câu"
        columns={columns}
        rows={query.data?.items}
        activeRowId={id}
        getRowId={(item) => item.id}
        onRowClick={(item) => set("passage", item.id)}
        loading={query.isPending}
        fetching={query.isFetching}
        error={query.isError ? apiErrorMessage(query.error) : undefined}
        onRetry={() => void query.refetch()}
        emptyTitle="Không có nhóm câu phù hợp"
        pagination={
          query.data && {
            page: list.page,
            pages: query.data.totalPages,
            total: query.data.totalCount,
            pageSize: PAGE_SIZE,
            onChange: (page) => set("page", String(page)),
          }
        }
      />
      {creating && (
        <PassageFormModal
          initialTestId={testId}
          initialPart={part}
          onClose={() => setCreating(false)}
          onSaved={(item) => {
            setCreating(false);
            list.update({
              passage: item.id,
              page: "",
              search: "",
              part: item.part,
              testId: item.testId ?? "",
              bankOnly: item.testId ? "" : "true",
            });
          }}
        />
      )}
      {id && <PassageDrawer key={id} id={id} onClose={() => set("passage", "")} />}
    </AdminPage>
  );
}

function PassageDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = usePassageDetail(id);
  const item = detail.data;
  const exam = useExamDetail(item?.testId);
  const [editing, setEditing] = useState<Passage | null>(null);
  const [adding, setAdding] = useState(false);
  const part = item ? partNumber(item.part) : 0;
  const path = item?.testId ? `/admin/exams/list/${item.testId}` : "/admin/exams";
  return (
    <Drawer
      open
      title={toPlainText(item?.title) || "Nhóm câu"}
      size="lg"
      onClose={onClose}
      subtitle={
        item
          ? `Part ${part} · ${item.passageType || "Nhóm câu"} · Thứ tự ${item.orderIndex}`
          : undefined
      }
    >
      {detail.isPending || detail.isError ? (
        <BankStatus
          loading={detail.isPending}
          error={detail.error}
          retry={() => void detail.refetch()}
        />
      ) : (
        item && (
          <>
            <BankActions
              target={{ type: "ToeicPassage", id: item.id }}
              detailKey={bankKeys.passage(id)}
              refreshing={detail.isFetching}
              name={toPlainText(item.title) || `nhóm ${id.slice(0, 8)}`}
              onEdit={() => setEditing(item)}
              onDelete={() => examBankApi.deletePassage(item.id)}
              deleteHint="Chỉ xóa được nhóm không còn câu hỏi liên kết."
              onDeleted={onClose}
            />
            {item.testId ? (
              <ButtonLink to={`/admin/exams/list?exam=${item.testId}`}>
                {exam.data?.title ?? "Xem đề thi"}
              </ButtonLink>
            ) : (
              <span>Ngân hàng độc lập</span>
            )}
            <DrawerSection title={`Câu hỏi liên kết (${item.questions.length})`}>
              <div className={styles.actions}>
                {item.questions.map((q, index) => (
                  <ButtonLink
                    key={q.id}
                    size="sm"
                    to={`${path}/part-${part}?question=${q.id}`}
                    title={questionSummary(q, part)}
                  >
                    Câu {q.questionNumber ?? index + 1}
                  </ButtonLink>
                ))}
                <Button size="sm" onClick={() => setAdding(true)}>
                  Thêm câu hỏi
                </Button>
              </div>
            </DrawerSection>
            <QuestionMedia image={item.imageUrl} audio={item.audioUrl} />
            {item.content && (
              <DrawerSection title="Nội dung">
                <RichText value={item.content} variant="document" />
              </DrawerSection>
            )}
            {item.contentTranslation && (
              <DrawerSection title="Bản dịch">
                <RichText value={item.contentTranslation} />
              </DrawerSection>
            )}
            {item.transcript && (
              <DrawerSection title="Transcript">
                <RichText value={item.transcript} />
              </DrawerSection>
            )}
            {adding && (
              <QuestionFormModal
                initialPart={part}
                initialTestId={item.testId}
                initialPassageId={id}
                onClose={() => setAdding(false)}
                onSaved={() => setAdding(false)}
              />
            )}
          </>
        )
      )}
      {editing && (
        <PassageFormModal
          passage={editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      )}
    </Drawer>
  );
}
