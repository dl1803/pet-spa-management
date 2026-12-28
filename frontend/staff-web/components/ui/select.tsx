import type { ComponentProps } from "react";

// Ô chọn dạng danh sách thả. Web nhân viên: cao tối thiểu 44px (Design-System 3).
const selectClass =
  "block min-h-11 w-full cursor-pointer min-w-0 appearance-auto whitespace-nowrap rounded-control border border-control bg-white px-3 text-ink tabular-nums focus:border-lagoon focus:outline-2 focus:outline-offset-1 focus:outline-lagoon disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-ink";

export function Select({ children, ...rest }: Omit<ComponentProps<"select">, "className">) {
  return (
    <select className={selectClass} {...rest}>
      {children}
    </select>
  );
}
