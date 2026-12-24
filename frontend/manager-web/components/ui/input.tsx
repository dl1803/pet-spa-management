import type { ComponentProps } from "react";
import { Icon, type IconName } from "@/components/icons";

const controlClass =
  "block min-h-11 w-full rounded-control border border-control bg-white max-sm:text-base px-3 tabular-nums text-ink placeholder:text-muted focus:border-lagoon focus:outline-2 focus:outline-offset-1 focus:outline-lagoon aria-[invalid=true]:border-danger aria-[invalid=true]:focus:outline-danger [&:read-only:not(select)]:bg-mist disabled:bg-disabled disabled:text-disabled-ink";

type InputProps = Omit<ComponentProps<"input">, "className"> & {
  // Biểu tượng trang trí đầu ô (màn đăng nhập: điện thoại, khóa).
  prefixIcon?: IconName;
  // Đơn vị hiển thị cuối ô: “đ”, “phút”. Trang trí; nhãn ô phải nêu đơn vị.
  suffix?: string;
};

// Tương thích `register` của React Hook Form (React 19 nhận `ref` như prop).
export function Input({ prefixIcon, suffix, ...rest }: InputProps) {
  if (!prefixIcon && !suffix) return <input className={controlClass} {...rest} />;
  const className = [controlClass, prefixIcon ? "pl-[38px]" : "", suffix ? "pr-14 max-sm:pr-8" : ""].filter(Boolean).join(" ");
  return (
    <div className="relative">
      {prefixIcon && (
        <Icon name={prefixIcon} className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
      )}
      <input className={className} {...rest} />
      {suffix && (
        <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function Textarea(props: Omit<ComponentProps<"textarea">, "className">) {
  return <textarea className={`${controlClass} min-h-16 resize-y py-2.5`} {...props} />;
}

export function Select({ children, ...rest }: Omit<ComponentProps<"select">, "className">) {
  return (
    <div className="relative">
      <select className={`${controlClass} cursor-pointer appearance-none pr-9`} {...rest}>
        {children}
      </select>
      <Icon name="chev-d" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
    </div>
  );
}
