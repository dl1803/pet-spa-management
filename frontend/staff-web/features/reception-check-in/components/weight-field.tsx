import type { UseFormRegisterReturn } from "react-hook-form";
import { Field } from "@/components/ui/field";

const weightInputClass =
  "h-[52px] w-full rounded-[10px] border border-control bg-white pl-3 pr-10 text-xl font-bold text-ink transition-colors tabular-nums " +
  "not-disabled:hover:border-lagoon focus:border-lagoon focus:outline-2 focus:outline-offset-1 focus:outline-lagoon " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger " +
  "aria-[invalid=true]:focus:outline-danger " +
  "disabled:cursor-not-allowed disabled:border-line disabled:bg-disabled disabled:text-disabled-ink";

type WeightFieldProps = {
  id: string;
  registration?: UseFormRegisterReturn;
  readOnlyValue?: string;
  error?: string;
};

export function WeightField({ id, registration, readOnlyValue, error }: WeightFieldProps) {
  const isReadOnly = registration === undefined;

  return (
    <div className="w-[260px] max-[640px]:w-full">
      <Field id={id} label="Cân nặng thực tế (kg)" required={!isReadOnly} error={error}>
        {(control) => (
          <div className="relative">
            {isReadOnly ? (
              <input {...control} type="text" readOnly disabled value={readOnlyValue ?? ""} className={weightInputClass} />
            ) : (
              <input
                {...control}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className={weightInputClass}
                {...registration}
              />
            )}
            <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">
              kg
            </span>
          </div>
        )}
      </Field>
    </div>
  );
}

