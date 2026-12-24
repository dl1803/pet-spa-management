import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import type { CustomerDetail } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";

type CustomerLoginDialogProps = {
  customer: CustomerDetail;
  isSubmitting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function DeactivateCustomerDialog({
  customer,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: CustomerLoginDialogProps) {
  return (
    <ConfirmDialog
      icon="lock"
      tone="danger"
      title={`Khóa đăng nhập của ${customer.fullName}?`}
      description="Khách sẽ không thể đăng nhập vào web khách hàng cho tới khi được mở khóa."
      confirmLabel="Khóa đăng nhập"
      cancelLabel="Hủy"
      disabled={isSubmitting}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <div className="space-y-3 text-sm">
        <div className="rounded-surface border border-line-soft bg-oat/70 p-3">
          <p className="font-semibold">{customer.fullName}</p>
          <p className="text-muted tabular-nums">{formatPhone(customer.phone)}</p>
        </div>
        <ul className="list-disc space-y-1 pl-[18px]">
          <li>Mọi phiên đăng nhập hiện tại của khách sẽ bị kết thúc ngay lập tức.</li>
          <li>Lịch hẹn đã có, chăm sóc tại quầy, thanh toán và lịch sử vẫn giữ nguyên.</li>
          <li>Quyền tự đặt lịch được quản lý riêng, không tự thay đổi khi khóa đăng nhập.</li>
        </ul>
      </div>
    </ConfirmDialog>
  );
}

export function ActivateCustomerDialog({
  customer,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: CustomerLoginDialogProps) {
  return (
    <Modal
      icon="unlock"
      tone="teal"
      title={`Mở khóa đăng nhập cho ${customer.fullName}?`}
      description="Khách sẽ có thể đăng nhập lại bằng mật khẩu hiện có."
      onClose={isSubmitting ? () => {} : onCancel}
    >
      <div className="space-y-4 px-6 pb-6 pt-4 text-sm">
        <div className="rounded-surface border border-line-soft bg-oat/70 p-3">
          <p className="font-semibold">{customer.fullName}</p>
          <p className="text-muted tabular-nums">{formatPhone(customer.phone)}</p>
        </div>

        <ul className="list-disc space-y-1 pl-[18px]">
          <li>Thao tác này chỉ mở lại quyền đăng nhập vào tài khoản đã liên kết.</li>
          {customer.isBookingLocked && (
            <li>
              Khách hiện vẫn đang <strong>bị khóa tự đặt lịch</strong>. Nếu cần gỡ khóa đặt lịch, hãy thực hiện riêng.
            </li>
          )}
        </ul>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" data-initial-focus="" disabled={isSubmitting} onClick={onCancel}>
            Hủy
          </Button>
          <Button disabled={isSubmitting} aria-busy={isSubmitting || undefined} onClick={onConfirm}>
            {isSubmitting ? "Đang mở khóa…" : "Mở khóa đăng nhập"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
