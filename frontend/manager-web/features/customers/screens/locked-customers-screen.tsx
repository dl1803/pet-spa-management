"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { useToast } from "@/components/feedback/toast";
import type { Customer } from "@/lib/api/types";
import { useConfig } from "@/lib/queries/config";
import { useLockedCustomers, useUnlockBooking } from "@/lib/queries/customers";
import { LockedCustomerTable } from "../components/locked-customer-table";
import { LockedCustomersGate } from "../components/locked-customers-gate";
import { UnlockBookingDialog } from "../components/unlock-booking-dialog";
import { LOCKED_CUSTOMER_MESSAGES } from "../list";

// MW-09 – Khách hàng bị khóa tự đặt lịch. Danh sách từ GET /customers, gỡ khóa bằng POST /customers/{id}/unlock-booking.
export function LockedCustomersScreen() {
  const { showError, showSuccess } = useToast();
  const lockedQuery = useLockedCustomers();
  const config = useConfig();
  const threshold = config.data?.settings["NoShow.LockThreshold"];
  const days = config.data?.settings["NoShow.WindowDays"];
  const subtitle = typeof threshold === "number" && typeof days === "number"
    ? `Hệ thống tự khóa khi khách vắng mặt quá ${threshold} lần trong ${days} ngày. Gỡ khóa sau khi khách liên hệ hotline.`
    : LOCKED_CUSTOMER_MESSAGES.subtitle;
  const unlockBooking = useUnlockBooking();
  const [unlocking, setUnlocking] = useState<Customer | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const customers = lockedQuery.data?.items ?? [];

  function handleConfirm() {
    if (!unlocking) return;
    const target = unlocking;
    setUnlocking(null);
    // 409 CUSTOMER_NOT_LOCKED/404: hook đã làm mới danh sách; ở đây chỉ báo lỗi (MW-09·D1, Frontend-Conventions 5.2).
    unlockBooking.mutate(target.customerId, {
      onSuccess: () => showSuccess(LOCKED_CUSTOMER_MESSAGES.success),
      onError: (error) => showError(error),
    });
    // Nút đã mở hộp thoại có thể đã biến mất cùng dòng khách: trả focus về tiêu đề.
    headingRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 ref={headingRef} tabIndex={-1}>{LOCKED_CUSTOMER_MESSAGES.title}</h1>
        <p className="mt-1 text-muted">{subtitle}</p>
      </header>
      <LockedCustomersGate
        hasData={lockedQuery.data !== undefined}
        isPending={lockedQuery.isPending}
        error={lockedQuery.error}
        onRetry={() => void lockedQuery.refetch()}
      >
        <LockedCustomerTable customers={customers} onUnlock={setUnlocking} />
      </LockedCustomersGate>
      <Alert tone="neutral" icon="info">{LOCKED_CUSTOMER_MESSAGES.note}</Alert>
      {unlocking && (
        <UnlockBookingDialog customer={unlocking} onConfirm={handleConfirm} onCancel={() => setUnlocking(null)} />
      )}
    </div>
  );
}
