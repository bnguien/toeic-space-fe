import { useId, type FormEventHandler, type ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import form from "../adminForm.module.css";
import { Button, Modal } from "../ui";
import { bankError } from "./bankErrors";
import styles from "./BankEditor.module.css";

interface EditorProps {
  title: string;
  children: ReactNode;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  disabled?: boolean;
}

export function BankEditor({
  title,
  children,
  pending,
  error,
  onClose,
  onSubmit,
  disabled,
}: EditorProps) {
  const id = useId();
  return (
    <Modal
      open
      title={title}
      width={760}
      busy={pending}
      onClose={onClose}
      footer={
        <>
          <Button disabled={pending} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form={id} variant="primary" disabled={pending || disabled}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
        </>
      }
    >
      <form
        id={id}
        className={form.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending && !disabled) onSubmit(event);
        }}
      >
        <fieldset className={styles.fields} disabled={pending}>
          {children}
        </fieldset>
        {error != null && (
          <p role="alert" className={form.error}>
            {bankError(error)}
          </p>
        )}
      </form>
    </Modal>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={form.field}>
      <span className={form.label}>{label}</span>
      {children}
    </label>
  );
}

function validUrl(value: string) {
  if (!/^https?:\/\//i.test(value.trim()) || /[<>"\p{Cc}]/u.test(value)) return false;
  try {
    return Boolean(new URL(value.trim()).hostname);
  } catch {
    return false;
  }
}

export function MediaFields({
  audio,
  image,
  requireImage,
}: {
  audio: UseFormRegisterReturn;
  image?: UseFormRegisterReturn;
  requireImage?: boolean;
}) {
  return (
    <div className={form.grid}>
      <Field label="URL âm thanh">
        <input
          className={form.control}
          {...audio}
          maxLength={1000}
          placeholder="https://…"
          onInput={(event) => {
            const input = event.currentTarget;
            input.setCustomValidity(
              !input.value.trim() || validUrl(input.value)
                ? ""
                : "Nhập URL HTTP hoặc HTTPS hợp lệ.",
            );
          }}
        />
      </Field>
      {image && (
        <Field label={requireImage ? "URL hình ảnh *" : "URL hình ảnh"}>
          <input
            className={form.control}
            {...image}
            required={requireImage}
            maxLength={1000}
            placeholder="https://…"
            onInput={(event) => {
              const input = event.currentTarget;
              const valid =
                !input.value || input.value.split(/<\s*image_split\s*\/?\s*>/i).every(validUrl);
              input.setCustomValidity(valid ? "" : "Nhập URL ảnh HTTP hoặc HTTPS hợp lệ.");
            }}
          />
          <span className={form.hint}>Nhiều ảnh cách nhau bằng &lt;image_split&gt;.</span>
        </Field>
      )}
    </div>
  );
}
