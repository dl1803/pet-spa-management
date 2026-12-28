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
            className={`inline-flex grow cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full focus-visible:outline-offset-[-2px] px-3.5 py-[7px] text-sm max-sm:gap-1 max-sm:px-2.5 max-sm:text-[13px] ${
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
