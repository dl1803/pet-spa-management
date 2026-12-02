import type { ButtonHTMLAttributes } from "react";

type ButtonProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "danger-solid";
  size?: "sm" | "md" | "lg";
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">;

const baseClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-control border font-semibold leading-none transition-colors duration-120 ease-standard disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-ink max-[640px]:whitespace-normal max-[640px]:text-center max-[640px]:leading-[18px]";

const variantClass = {
  primary: "border-transparent bg-lagoon text-white enabled:hover:bg-lagoon-700",
  secondary: "border-control bg-white text-lagoon-700 enabled:hover:bg-lagoon-25",
  ghost: "border-transparent bg-transparent text-ink enabled:hover:bg-line-soft",
  // Nút nguy hiểm ở thao tác chính của màn, như “Từ chối” (Design-System 4.1).
  danger: "border-danger bg-white text-danger enabled:hover:bg-danger-50",
  // Nút xác nhận trong hộp thoại nguy hiểm (Design-System 4.1).
  "danger-solid": "border-transparent bg-danger text-white enabled:hover:bg-danger/90",
} as const;

const sizeClass = {
  sm: "min-h-[34px] px-3 text-[13px]",
  md: "min-h-[42px] px-4 text-sm",
  lg: "min-h-12 px-[22px] text-[15px]",
} as const;

export function Button({ variant = "primary", size = "md", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={`${baseClass} ${variantClass[variant]} ${sizeClass[size]}`} {...rest} />;
}
