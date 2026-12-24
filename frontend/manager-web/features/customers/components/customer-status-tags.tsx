import { Tag } from "@/components/ui/tag";
import type { CustomerAccountStatus } from "@/lib/api/types";

export const ACCOUNT_STATUS_LABELS: Record<CustomerAccountStatus, string> = {
  WalkIn: "Vãng lai · Chưa có tài khoản",
  Active: "Hoạt động",
  Disabled: "Đã khóa đăng nhập",
};

export function CustomerAccountStatusTag({ status }: { status: CustomerAccountStatus }) {
  if (status === "WalkIn") return <Tag tone="default">{ACCOUNT_STATUS_LABELS.WalkIn}</Tag>;
  if (status === "Active") return <Tag tone="ok">{ACCOUNT_STATUS_LABELS.Active}</Tag>;
  return <Tag tone="danger">{ACCOUNT_STATUS_LABELS.Disabled}</Tag>;
}

export function CustomerBookingLockTag({
  accountStatus,
  isBookingLocked,
}: {
  accountStatus: CustomerAccountStatus;
  isBookingLocked: boolean;
}) {
  if (isBookingLocked) return <Tag tone="warn">Khóa tự đặt lịch</Tag>;
  if (accountStatus === "WalkIn") return <Tag tone="default">Chưa có tài khoản</Tag>;
  return <Tag tone="ok">Được tự đặt lịch</Tag>;
}
