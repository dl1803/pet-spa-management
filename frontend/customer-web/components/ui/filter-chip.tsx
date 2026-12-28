import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

type FilterChipProps = {
  active: boolean;
  onClick: () => void;
  icon?: IconName;
  children: ReactNode;
};

export function FilterChip({ active, onClick, icon, children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium ${
        active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-control"
      }`}
    >
      {icon && <Icon name={icon} className="size-3.5" />}
      {children}
    </button>
  );
}
