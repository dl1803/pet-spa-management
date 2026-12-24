import type { ReactNode } from "react";

type SegmentedItem = {
  value: string;
  label: ReactNode;
};

type SegmentedControlProps = {
  label: string;
  items: SegmentedItem[];
  value: string;
  onChange: (value: string) => void;
};

// Nhóm nút chọn một giá trị. Vùng chạm cao tối thiểu 44px theo Web Nhân viên (UI-Screens mục 4).
export function SegmentedControl({ label, items, value, onChange }: SegmentedControlProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-line-soft p-[3px] max-sm:w-full"
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(item.value)}
            className={`inline-flex min-h-11 grow cursor-pointer items-center justify-center gap-2 rounded-full focus-visible:outline-offset-[-2px] px-3.5 text-sm sm:whitespace-nowrap max-sm:min-w-0 max-sm:flex-1 max-sm:justify-center max-sm:px-2 max-sm:py-1.5 max-sm:text-center max-sm:leading-tight ${
              isActive
                ? "bg-white font-semibold text-ink"
                : "font-medium text-muted hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
