"use client";

import { useState, type ComponentProps } from "react";
import { Icon, type IconName } from "@/components/icons";

const inputClass =
  "h-11 w-full rounded-control border border-control bg-white max-sm:text-base pl-3 pr-11 text-sm text-ink transition-colors " +
  "hover:border-lagoon focus:border-lagoon focus:outline-2 focus:outline-offset-1 focus:outline-lagoon " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger " +
  "aria-[invalid=true]:focus:outline-danger " +
  "disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-ink";

type PasswordInputProps = Omit<ComponentProps<"input">, "className" | "type"> & {
  prefixIcon?: IconName;
  toggleLabel?: string;
};

export function PasswordInput({ prefixIcon, toggleLabel = "mật khẩu", ...rest }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      {prefixIcon && (
        <Icon
          name={prefixIcon}
          className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted"
        />
      )}
      <input
        type={visible ? "text" : "password"}
        className={`${inputClass} ${prefixIcon ? "pl-[38px]" : ""}`}
        {...rest}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? `Ẩn ${toggleLabel}` : `Hiện ${toggleLabel}`}
        aria-pressed={visible}
        disabled={rest.disabled}
        className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-control text-muted hover:bg-mist hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-lagoon disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Icon name={visible ? "eye-off" : "eye"} className="size-[18px]" />
      </button>
    </div>
  );
}
