import { Icon } from "@/components/icons";

type PagerProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  // Khoảng cách phía trên; mặc định như Web Khách hàng, chân bảng truyền chuỗi rỗng.
  className?: string;
};

const buttonClass =
  "grid h-8 min-w-8 cursor-pointer place-items-center rounded-lg border px-2 text-[13px] disabled:cursor-not-allowed disabled:opacity-50";

export function Pager({ page, pageSize, total, onPageChange, className = "mt-5" }: PagerProps) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;

  const pages = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : [...new Set([1, Math.max(2, page - 1), page, Math.min(totalPages - 1, page + 1), totalPages])].sort((a, b) => a - b);

  return (
    <nav aria-label="Phân trang" className={`flex flex-wrap justify-end gap-1 ${className}`}>
      <button
        type="button"
        aria-label="Trang trước"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={`${buttonClass} border-line bg-white text-ink`}
      >
        <Icon name="chev-l" className="size-4" />
      </button>
      {pages.flatMap((number, index) => {
        const button = (
          <button
            key={number}
            type="button"
            aria-label={`Trang ${number}`}
            aria-current={number === page ? "page" : undefined}
            onClick={() => onPageChange(number)}
            className={`${buttonClass} ${
              number === page ? "border-lagoon bg-lagoon font-semibold text-white" : "border-line bg-white text-ink"
            }`}
          >
            {number}
          </button>
        );
        if (index === 0 || number - pages[index - 1] === 1) return button;
        return [<span key={`gap-${number}`} aria-hidden="true" className="px-1 leading-8 text-muted">…</span>, button];
      })}
      <button
        type="button"
        aria-label="Trang sau"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className={`${buttonClass} border-line bg-white text-ink`}
      >
        <Icon name="chev-r" className="size-4" />
      </button>
    </nav>
  );
}
