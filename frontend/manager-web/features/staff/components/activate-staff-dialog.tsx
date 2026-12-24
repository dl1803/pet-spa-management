import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { Staff } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";
import { STAFF_ROLE_LABELS } from "@/lib/labels";

type ActivateStaffDialogProps = {
  staff: Staff;
  isSubmitting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ActivateStaffDialog({
  staff,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ActivateStaffDialogProps) {
  return (
    <Modal
      icon="unlock"
      tone="teal"
      title={`Mở khóa đăng nhập cho ${staff.fullName}?`}
      description="Tài khoản nhân viên sẽ có thể đăng nhập trở lại ngay sau khi mở khóa."
      onClose={isSubmitting ? () => {} : onCancel}
    >
      <div className="space-y-4 px-6 pb-6 pt-4">
        <div className="rounded-surface border border-line-soft bg-oat/70 p-3.5 text-sm">
          <p className="font-semibold">{staff.fullName}</p>
          <p className="text-muted tabular-nums">
            {formatPhone(staff.userName)} · {STAFF_ROLE_LABELS[staff.staffRole]}
          </p>
        </div>

        <ul className="list-disc space-y-1 pl-[18px] text-sm">
          <li>Các lịch hẹn đã hủy phân công trước đây sẽ <strong>không</strong> tự động khôi phục.</li>
          <li>Sau khi mở lại, hãy vào mục <strong>Lịch làm việc</strong> để kiểm tra ca và phân công thủ công.</li>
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
