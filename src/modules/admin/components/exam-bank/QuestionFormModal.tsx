import { useState } from "react";
import { isAxiosError } from "axios";
import { useForm } from "react-hook-form";
import { examBankApi } from "../../api/exam-bank.api";
import { useBankMutation, usePassageDetail } from "../../hooks/useExamBank";
import type { QuestionDetail, QuestionInput } from "../../types/exam-bank.types";
import form from "../adminForm.module.css";
import { BankEditor, Field, MediaFields } from "./BankEditor";
import { ExamPicker, PassagePicker } from "./BankPickers";
import {
  DIFFICULTY_LABELS,
  PART_NAMES,
  PASSAGE_PARTS,
  QUESTION_RANGES,
  partNumber,
} from "./bank.constants";

interface Props {
  initialPart: number;
  initialTestId?: string | null;
  initialPassageId?: string;
  question?: QuestionDetail;
  onClose: () => void;
  onSaved: (question: QuestionDetail) => void;
}

type Fields = Omit<QuestionInput, "part" | "testId" | "passageId" | "correctAnswer"> & {
  correctAnswer: QuestionInput["correctAnswer"] | "";
};

export function QuestionFormModal({
  initialPart,
  initialTestId,
  initialPassageId,
  question,
  onClose,
  onSaved,
}: Props) {
  // Freeze both content and expectedVersion at the start of the edit, even if a refetch succeeds.
  const [original] = useState(question);
  const [testId, setTestId] = useState(original ? original.testId : initialTestId || null);
  const [part, setPart] = useState<QuestionInput["part"]>(
    original?.part ?? (`Part${initialPart}` as QuestionInput["part"]),
  );
  const [passageId, setPassageId] = useState(
    original ? original.passageId : (initialPassageId ?? null),
  );
  const grouped = PASSAGE_PARTS.includes(part);
  const passage = usePassageDetail(passageId);
  const validGroup =
    !grouped ||
    (!!passage.data &&
      !passage.isError &&
      passage.data.part === part &&
      passage.data.testId === testId);
  const [min, max] = QUESTION_RANGES[part];
  const answers = part === "Part2" ? (["A", "B", "C"] as const) : (["A", "B", "C", "D"] as const);
  const { register, handleSubmit, setValue, getValues } = useForm<Fields>({
    defaultValues: {
      questionNumber: original?.questionNumber ?? null,
      orderIndex: original?.orderIndex ?? 0,
      questionText: original?.questionText ?? "",
      audioUrl: original?.audioUrl ?? "",
      imageUrl: original?.imageUrl ?? "",
      optionA: original?.optionA ?? "",
      optionB: original?.optionB ?? "",
      optionC: original?.optionC ?? "",
      optionD: original?.optionD ?? "",
      correctAnswer: original?.correctAnswer ?? "",
      explanation: original?.explanation ?? "",
      transcript: original?.transcript ?? "",
      transcriptTranslation: original?.transcriptTranslation ?? "",
      difficultyLevel: original?.difficultyLevel ?? "Medium",
      topic: original?.topic ?? "",
      preferAiExplanation: original?.preferAiExplanation ?? false,
    },
  });
  const save = useBankMutation((input: QuestionInput) =>
    original
      ? examBankApi.updateQuestion(original.id, input, original.version)
      : examBankApi.createQuestion(input),
  );
  const fixedGroup = !!initialPassageId && !original;
  const stale =
    isAxiosError(save.error) && save.error.response?.data?.code === "concurrency_conflict";
  const submit = handleSubmit((fields) => {
    if (!validGroup || !fields.correctAnswer || (part === "Part2" && fields.correctAnswer === "D"))
      return;
    save.mutate(
      {
        ...fields,
        testId,
        part,
        correctAnswer: fields.correctAnswer,
        passageId: grouped ? passageId : null,
        questionNumber: testId ? fields.questionNumber : null,
        optionD: part === "Part2" ? null : fields.optionD,
      },
      { onSuccess: onSaved },
    );
  });
  return (
    <BankEditor
      title={original ? "Chỉnh sửa câu hỏi" : "Tạo câu hỏi"}
      pending={save.isPending}
      disabled={!validGroup || stale}
      error={save.error}
      onClose={onClose}
      onSubmit={submit}
    >
      <p className={form.scope}>
        {original
          ? `Phiên bản ${original.version} · Đang dùng trong ${original.practiceSetIds.length} bộ luyện tập`
          : "Câu mới có trạng thái Đang sử dụng. Bạn có thể đổi trạng thái sau khi lưu."}
      </p>
      <ExamPicker
        id={testId}
        locked={fixedGroup}
        onChange={(next) => {
          if (next === testId) return;
          setTestId(next);
          setPassageId(null);
          setValue("questionNumber", null);
        }}
      />
      <div className={form.grid}>
        <Field label="Part *">
          <select
            className={form.control}
            value={part}
            disabled={fixedGroup || !!original?.practiceSetIds.length}
            onChange={(event) => {
              const next = event.target.value as QuestionInput["part"];
              setPart(next);
              setPassageId(null);
              setValue("questionNumber", null);
              if (next === "Part2" && getValues("correctAnswer") === "D")
                setValue("correctAnswer", "");
            }}
          >
            {PART_NAMES.map((name, index) => (
              <option key={name} value={`Part${index + 1}`}>
                Part {index + 1} · {name}
              </option>
            ))}
          </select>
        </Field>
        {testId && (
          <Field label={`Số câu (${min}–${max}) *`}>
            <input
              type="number"
              className={form.control}
              min={min}
              max={max}
              required
              {...register("questionNumber", { valueAsNumber: true })}
            />
          </Field>
        )}
        <Field label="Thứ tự *">
          <input
            type="number"
            className={form.control}
            required
            min={0}
            max={2147483647}
            {...register("orderIndex", { valueAsNumber: true })}
          />
        </Field>
      </div>
      {grouped && (
        <PassagePicker
          key={`${testId}-${part}`}
          id={passageId}
          testId={testId}
          part={part}
          onChange={setPassageId}
          locked={fixedGroup}
        />
      )}
      {grouped && !validGroup && !passage.isFetching && (
        <p className={form.error} role="alert">
          Chọn nhóm câu hợp lệ cho Part {partNumber(part)} trước khi lưu.
        </p>
      )}
      <Field label="Nội dung câu hỏi">
        <textarea className={form.control} rows={3} {...register("questionText")} />
      </Field>
      <MediaFields
        audio={register("audioUrl")}
        image={register("imageUrl")}
        requireImage={part === "Part1"}
      />
      <section className={form.section}>
        <div className={form.grid2}>
          {answers.map((letter) => (
            <Field key={letter} label={`Phương án ${letter} *`}>
              <textarea
                className={form.control}
                rows={2}
                required
                {...register(`option${letter}` as const)}
                onInput={(event) =>
                  event.currentTarget.setCustomValidity(
                    event.currentTarget.value.trim() ? "" : "Nhập phương án trả lời.",
                  )
                }
              />
            </Field>
          ))}
        </div>
        <div className={form.grid}>
          <Field label="Đáp án đúng *">
            <select className={form.control} required {...register("correctAnswer")}>
              <option value="">Chọn đáp án</option>
              {answers.map((letter) => (
                <option key={letter} value={letter}>
                  {letter}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Độ khó">
            <select className={form.control} {...register("difficultyLevel")}>
              {Object.entries(DIFFICULTY_LABELS).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Chủ đề">
            <input className={form.control} maxLength={200} {...register("topic")} />
          </Field>
        </div>
        <Field label="Giải thích">
          <textarea className={form.control} rows={3} {...register("explanation")} />
        </Field>
        <label className={form.checkRow}>
          <input type="checkbox" {...register("preferAiExplanation")} /> Ưu tiên giải thích bằng AI
        </label>
      </section>
      <Field label="Transcript">
        <textarea className={form.control} rows={3} {...register("transcript")} />
      </Field>
      <Field label="Bản dịch transcript">
        <textarea className={form.control} rows={3} {...register("transcriptTranslation")} />
      </Field>
    </BankEditor>
  );
}
