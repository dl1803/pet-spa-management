import type { ReactNode } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { Button } from "@/components/ui/button";
import { isForbiddenError } from "@/lib/api/errors";

type LockedCustomersGateProps = {
  // Đã có danh sách từ GET /customers (kể cả khi lần tải lại nền bị lỗi, giữ dữ liệu đang có).
  hasData: boolean;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
};

// MW-09 – chỉ hiện bảng khách bị khóa khi đã có dữ liệu từ server, để chưa tải xong không bị nhầm là không có khách nào bị khóa.
export function LockedCustomersGate({ hasData, isPending, error, onRetry, children }: LockedCustomersGateProps) {
  if (hasData) return <>{children}</>;

  if (isPending) {
    return (
      <p role="status" aria-busy="true" className="text-muted">
        Đang tải danh sách khách bị khóa…
      </p>
    );
  }

  if (isForbiddenError(error)) return <ForbiddenState />;

  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorAlert error={error} className="w-full" />
      <Button variant="secondary" onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}
