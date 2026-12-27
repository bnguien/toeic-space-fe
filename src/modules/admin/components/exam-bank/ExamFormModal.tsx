import { useForm } from "react-hook-form";
import { examBankApi } from "../../api/exam-bank.api";
import { useBankMutation } from "../../hooks/useExamBank";
import type { ExamDetail, ExamInput } from "../../types/exam-bank.types";
import form from "../adminForm.module.css";
import { BankEditor, Field, MediaFields } from "./BankEditor";

export function ExamFormModal({
  exam,
  onClose,
  onSaved,
}: {
  exam?: ExamDetail;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { register, handleSubmit } = useForm<ExamInput>({
    defaultValues: {
      code: exam?.code ?? "",
      title: exam?.title ?? "",
      category: exam?.category ?? "",
      year: exam?.year ?? null,
      description: exam?.description ?? "",
      audioUrl: exam?.audioUrl ?? "",
      durationMinutes: exam?.durationMinutes ?? 120,
      isActive: exam?.isActive ?? true,
    },
  });
  const save = useBankMutation((input: ExamInput) =>
    exam ? examBankApi.updateExam(exam.id, input) : examBankApi.createExam(input),
  );
  return (
    <BankEditor
      title={exam ? "Chỉnh sửa đề thi" : "Tạo đề thi"}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={handleSubmit((input) =>
        save.mutate(input, { onSuccess: (result) => onSaved(result.id) }),
      )}
    >
      {!exam && <p className={form.scope}>Đề mới được lưu dưới dạng bản nháp.</p>}
      <div className={form.grid}>
        <Field label="Mã đề *">
          <input
            className={form.control}
            {...register("code")}
            required
            maxLength={100}
            pattern="[A-Za-z0-9][A-Za-z0-9._\-]*"
            title="Bắt đầu bằng chữ hoặc số, có thể thêm dấu chấm, gạch dưới, gạch ngang."
          />
        </Field>
        <Field label="Tên đề *">
          <input
            className={form.control}
            {...register("title")}
            required
            maxLength={255}
            pattern=".*\S.*"
          />
        </Field>
      </div>
      <div className={form.grid}>
        <Field label="Danh mục">
          <input className={form.control} {...register("category")} maxLength={100} />
        </Field>
        <Field label="Năm">
          <input
            className={form.control}
            type="number"
            min={2000}
            max={2100}
            {...register("year", {
              setValueAs: (value) => (value === "" || value == null ? null : Number(value)),
            })}
          />
        </Field>
        <Field label="Thời lượng (phút) *">
          <input
            className={form.control}
            type="number"
            required
            min={1}
            max={300}
            {...register("durationMinutes", { valueAsNumber: true })}
          />
        </Field>
      </div>
      <Field label="Mô tả">
        <textarea className={form.control} rows={3} maxLength={2000} {...register("description")} />
      </Field>
      <MediaFields audio={register("audioUrl")} />
      <label className={form.checkRow}>
        <input type="checkbox" {...register("isActive")} /> Hiển thị cho học viên khi đã xuất bản
      </label>
    </BankEditor>
  );
}
