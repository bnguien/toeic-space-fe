import { useState } from "react";
import { useForm } from "react-hook-form";
import { examBankApi } from "../../api/exam-bank.api";
import { useBankMutation } from "../../hooks/useExamBank";
import type { Passage, PassageInput, PassageItem } from "../../types/exam-bank.types";
import form from "../adminForm.module.css";
import { BankEditor, Field, MediaFields } from "./BankEditor";
import { ExamPicker } from "./BankPickers";
import { PASSAGE_PARTS, PART_NAMES, partNumber } from "./bank.constants";

export function PassageFormModal({
  passage,
  initialTestId,
  initialPart,
  onClose,
  onSaved,
}: {
  passage?: Passage;
  initialTestId?: string;
  initialPart?: string;
  onClose: () => void;
  onSaved: (result: PassageItem) => void;
}) {
  const linked = Boolean(passage?.questions.length);
  const [testId, setTestId] = useState(passage ? passage.testId : initialTestId || null);
  const [part, setPart] = useState(
    passage?.part ?? PASSAGE_PARTS.find((item) => item === initialPart) ?? "Part3",
  );
  const [warning, setWarning] = useState("");
  const { register, handleSubmit } = useForm<Omit<PassageInput, "testId" | "part">>({
    defaultValues: {
      title: passage?.title ?? "",
      passageType: passage?.passageType ?? "",
      content: passage?.content ?? "",
      contentTranslation: passage?.contentTranslation ?? "",
      orderIndex: passage?.orderIndex ?? 0,
      audioUrl: passage?.audioUrl ?? "",
      imageUrl: passage?.imageUrl ?? "",
      transcript: passage?.transcript ?? "",
    },
  });
  const save = useBankMutation((input: PassageInput) =>
    passage ? examBankApi.updatePassage(passage.id, input) : examBankApi.createPassage(input),
  );
  const reading = part === "Part6" || part === "Part7";
  return (
    <BankEditor
      title={passage ? "Chỉnh sửa nhóm câu" : "Tạo nhóm câu"}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={handleSubmit((fields) => {
        if (reading && !fields.content?.trim() && !fields.imageUrl?.trim()) {
          setWarning("Nhóm Part 6 và 7 cần có nội dung hoặc hình ảnh.");
          return;
        }
        setWarning("");
        save.mutate({ ...fields, testId, part }, { onSuccess: onSaved });
      })}
    >
      <ExamPicker id={testId} onChange={setTestId} locked={linked} />
      {linked && (
        <p className={form.sectionHint}>Không thể đổi đề hoặc Part khi nhóm còn câu hỏi.</p>
      )}
      <div className={form.grid}>
        <Field label="Part *">
          <select
            className={form.control}
            disabled={linked}
            value={part}
            onChange={(event) => setPart(event.target.value as Passage["part"])}
          >
            {PASSAGE_PARTS.map((key) => (
              <option key={key} value={key}>
                Part {partNumber(key)} · {PART_NAMES[partNumber(key) - 1]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Loại nhóm">
          <input className={form.control} {...register("passageType")} maxLength={100} />
        </Field>
        <Field label="Thứ tự *">
          <input
            type="number"
            className={form.control}
            min={0}
            max={2147483647}
            required
            {...register("orderIndex", { valueAsNumber: true })}
          />
        </Field>
      </div>
      <Field label="Tiêu đề">
        <input className={form.control} {...register("title")} maxLength={500} />
      </Field>
      <Field label={reading ? "Nội dung đọc (bắt buộc nếu không có ảnh)" : "Nội dung bài nghe"}>
        <textarea className={form.control} rows={5} {...register("content")} />
      </Field>
      <Field label="Bản dịch nội dung">
        <textarea className={form.control} rows={3} {...register("contentTranslation")} />
      </Field>
      <MediaFields audio={register("audioUrl")} image={register("imageUrl")} />
      <Field label="Transcript">
        <textarea className={form.control} rows={4} {...register("transcript")} />
      </Field>
      {warning && (
        <p className={form.error} role="alert">
          {warning}
        </p>
      )}
    </BankEditor>
  );
}
