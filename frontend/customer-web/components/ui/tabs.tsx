import { useState, type KeyboardEvent } from "react";

type TabItem<T extends string> = {
  value: T;
  label: string;
  count?: number;
};

type TabsProps<T extends string> = {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function Tabs<T extends string>({ label, items, value, onChange }: TabsProps<T>) {
  const [focusedTab, setFocusedTab] = useState<T | null>(null);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowLeft":
        nextIndex = (index + items.length - 1) % items.length;
        break;
      case "ArrowRight":
        nextIndex = (index + 1) % items.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    event.currentTarget.closest('[role="tablist"]')
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusedTab(null);
      }}
      className="mb-5 flex gap-1 border-b border-line"
    >
      {items.map((item, index) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={(focusedTab ?? value) === item.value ? 0 : -1}
            onFocus={() => setFocusedTab(item.value)}
            onKeyDown={(event) => moveFocus(event, index)}
            onClick={() => onChange(item.value)}
            className={`-mb-px inline-flex cursor-pointer items-center justify-center gap-2 text-balance max-sm:min-h-11 max-sm:grow max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-[13px] border-b-2 px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lagoon-700 ${
              isActive ? "border-lagoon font-semibold text-lagoon-700" : "border-transparent font-medium text-muted hover:text-ink"
            }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={`rounded-label px-[7px] text-xs leading-[18px] ${
                  isActive ? "bg-lagoon-50 text-lagoon-700" : "bg-line-soft text-muted"
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
