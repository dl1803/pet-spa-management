import type { ButtonHTMLAttributes } from "react";

type ButtonProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "danger-solid";
  size?: "sm" | "md" | "lg";
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">;

const baseClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 min-w-0 whitespace-normal text-center py-1.5 rounded-full border font-medium leading-snug transition-colors duration-150 ease-standard disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-ink";

const variantClass = {
  primary: "border-transparent bg-action text-white enabled:hover:bg-lagoon-700",
  secondary: "border-control bg-white text-ink enabled:hover:bg-mist",
  ghost: "border-transparent bg-transparent text-ink enabled:hover:bg-line-soft",
  // Nút nguy hiểm ở thao tác chính của màn, như “Từ chối” (Design-System 4.1).
  danger: "border-danger bg-white text-danger enabled:hover:bg-danger-50",
  // Nút xác nhận trong hộp thoại nguy hiểm (Design-System 4.1).
  "danger-solid": "border-transparent bg-danger text-white enabled:hover:bg-danger/90",
} as const;

const sizeClass = {
  sm: "min-h-9 px-3 text-[13px]",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-[22px] text-[15px]",
} as const;

export function Button({ variant = "primary", size = "md", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={`${baseClass} ${variantClass[variant]} ${sizeClass[size]}`} {...rest} />;
}
