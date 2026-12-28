"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

type DropdownProps = {
  label: ReactNode;
  buttonClassName: string;
  menuClassName?: string;
  align?: "left" | "right";
  children: ReactNode;
};

export function Dropdown({
  label,
  buttonClassName,
  menuClassName,
  align = "left",
  children,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
        className={buttonClassName}
      >
        {label}
      </button>
      <div
        id={menuId}
        hidden={!open}
        onClick={(event) => {
          // Đóng menu sau khi chọn liên kết hoặc thao tác (ví dụ Đăng xuất, Gỡ hồ sơ).
          const item = (event.target as HTMLElement).closest("a, button");
          if (!item) return;
          setOpen(false);
          if (item.tagName === "BUTTON") buttonRef.current?.focus();
        }}
        className={`absolute top-[calc(100%+6px)] z-[70] min-w-[220px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-140px)] overflow-y-auto rounded-surface border border-line-soft bg-oat p-2 ${
          align === "right" ? "right-0" : "left-0"
        } ${menuClassName ?? ""}`}
      >
        {children}
      </div>
    </div>
  );
}

export const dropdownItemClass =
  "flex w-full items-center gap-2.5 min-h-11 rounded-control px-3 py-2.5 text-left text-sm text-ink hover:bg-mist";
