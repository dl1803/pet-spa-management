import type { ComponentProps } from "react";
import { Icon, type IconName } from "@/components/icons";

const controlClass =
  "w-full rounded-control border border-control bg-white max-sm:text-base px-3 text-sm text-ink transition-colors " +
  "hover:border-lagoon focus:border-lagoon focus:outline-2 focus:outline-offset-1 focus:outline-lagoon " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger " +
  "aria-[invalid=true]:focus:outline-danger " +
  "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-ink";

const inputClass = `h-11 ${controlClass}`;
// Ô nhiều dòng: cao tối thiểu 84px, kéo giãn theo chiều dọc.
const textareaClass = `min-h-[84px] resize-y py-2.5 leading-5 ${controlClass}`;

type InputProps = Omit<ComponentProps<"input">, "className"> & {
  prefixIcon?: IconName;
  // Đơn vị hiển thị cuối ô (“kg”, “cm”). Trang trí; nhãn ô phải nêu đơn vị.
  suffix?: string;
};

export function Input({ prefixIcon, suffix, ...rest }: InputProps) {
  const input = (
    <input
      className={`${inputClass} ${prefixIcon ? "pl-[38px]" : ""} ${suffix ? "pr-11" : ""}`}
      {...rest}
    />
  );
  if (!prefixIcon && !suffix) return input;

  return (
    <div className="relative">
      {prefixIcon && (
        <Icon name={prefixIcon} className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
      )}
      {input}
      {suffix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted"
        >
          {suffix}
        </span>
      )}
    </div>
  );
}

export function Textarea(props: Omit<ComponentProps<"textarea">, "className">) {
  return <textarea className={textareaClass} {...props} />;
}
