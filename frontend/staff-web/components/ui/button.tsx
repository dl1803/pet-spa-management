import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

type ButtonStyleProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "danger-solid";
  size?: "sm" | "md" | "lg";
  block?: boolean;
};

const baseClass =
  "inline-flex items-center justify-center gap-2 min-w-0 whitespace-normal text-center py-1.5 rounded-full border font-medium leading-snug transition-colors duration-150 ease-standard disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-ink";

const variantClass = {
  primary: "border-transparent bg-action text-white not-disabled:hover:bg-lagoon-700",
  secondary: "border-control bg-white text-ink not-disabled:hover:bg-mist",
  danger: "border-danger bg-white text-danger not-disabled:hover:bg-danger-50",
  "danger-solid": "border-transparent bg-danger text-white not-disabled:hover:bg-danger/90",
  ghost: "border-transparent bg-transparent text-ink not-disabled:hover:bg-line-soft",
} as const;

const sizeClass = {
  sm: "min-h-11 px-3 text-[13px]",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-[22px] text-[15px]",
} as const;

function buttonClass({
  variant = "primary",
  size = "md",
  block = false,
  loading = false,
}: ButtonStyleProps & { loading?: boolean }) {
  const cursor = loading ? "cursor-wait" : "cursor-pointer";
  return `${baseClass} ${cursor} ${variantClass[variant]} ${sizeClass[size]}${block ? " w-full" : ""}`;
}

type ButtonProps = ButtonStyleProps & {
  loading?: boolean;
  loadingText?: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">;

export function Button({
  variant,
  size,
  block,
  type = "button",
  loading = false,
  loadingText,
  disabled = false,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, block, loading })}
      {...rest}
    >
      {loading ? (
        <>
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current/40 border-t-current"
          />
          {loadingText ?? "Đang gửi…"}
        </>
      ) : (
        children
      )}
    </button>
  );
}

type ButtonLinkProps = ButtonStyleProps & Omit<ComponentProps<typeof Link>, "className">;

export function ButtonLink({ variant, size, block, ...rest }: ButtonLinkProps) {
  return <Link className={buttonClass({ variant, size, block })} {...rest} />;
}
