import type { ReactNode } from "react";
import { FieldError } from "@/components/feedback/field-error";

export type FieldControlProps = {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  "aria-required": true | undefined;
};

type FieldProps = {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  // Ghi chú ngắn sau nhãn, ví dụ “(chỉ cần với chó)”.
  note?: string;
  hint?: string;
  error?: string;
  children: (control: FieldControlProps) => ReactNode;
};

export function Field({ id, label, required = false, optional = false, note, hint, error, children }: FieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="flex min-w-0 flex-col">
      <label htmlFor={id} className="mb-1.5 text-[13px] font-semibold leading-[18px]">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-danger">
            *
          </span>
        )}
        {optional && <span className="font-normal text-muted"> (không bắt buộc)</span>}
        {note && <span className="font-normal text-muted"> ({note})</span>}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined,
        "aria-required": required ? true : undefined,
      })}
      {hint && <p id={hintId} className="mt-1 text-xs text-muted">{hint}</p>}
      <FieldError id={errorId} message={error} />
    </div>
  );
}

