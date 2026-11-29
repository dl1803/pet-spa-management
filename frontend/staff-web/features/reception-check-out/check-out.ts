import type { IconName } from "@/components/icons";
import { toApiError } from "@/lib/api/errors";
import type { Appointment, AppointmentDetail, Cage, Payment, PaymentKind, Pet, SizeGroup, Species } from "@/lib/api/types";
import { formatShortDate, formatTime } from "@/lib/format";
import { PAYMENT_METHOD_LABELS, SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { getStoreDateKey } from "@/lib/time";

// Chuồng của lịch lưu trú, lấy từ GET /cages theo cageId của lịch.
export type CheckOutCage = { code: string; species: Species; sizeGroup: SizeGroup };

export type CheckOutData = {
  appointment: AppointmentDetail;
  pet: Pet;
  cage: CheckOutCage | null;
  // GET /appointments/{id}/payments: tối đa hai khoản (Stay, LateFee).
  payments: Payment[];
};

// Một dòng của danh sách lịch trả; CheckOutData là tập con thỏa kiểu này.
export type ReturnListItem = { appointment: Appointment; pet: Pet; cage: CheckOutCage | null };

export const NOT_CHECK_OUT_STEP_MESSAGE = "Lịch này không còn ở bước trả thú cưng.";
export const STAY_UNPAID_LOCK_REASON = "Cần thu tiền lưu trú trước khi hoàn tất.";
export const LATE_FEE_LOCK_REASON = "Cần thu phí trả muộn trước khi hoàn tất.";

export function canCheckOut(appointment: AppointmentDetail) {
  return appointment.type === "Hotel" && appointment.status === "InStay";
}

export function findPayment(payments: Payment[], kind: PaymentKind): Payment | null {
  return payments.find((payment) => payment.kind === kind) ?? null;
}

export type CheckOutGate = { ready: true } | { ready: false; reason: string };

// Khóa nút xác nhận khi tiền lưu trú hoặc phí trả muộn chưa thanh toán.
export function getCheckOutGate(payments: Payment[]): CheckOutGate {
  const stay = findPayment(payments, "Stay");
  if (stay !== null && stay.status !== "Paid") return { ready: false, reason: STAY_UNPAID_LOCK_REASON };
  const lateFee = findPayment(payments, "LateFee");
  if (lateFee !== null && lateFee.status !== "Paid") return { ready: false, reason: LATE_FEE_LOCK_REASON };
  return { ready: true };
}

// Số phút trễ so với giờ trả dự kiến, làm tròn đến phút; số âm là trả sớm; 0 khi giờ dự kiến không hợp lệ.
export function getMinutesLate(plannedCheckOut: string, nowMs: number) {
  const diff = nowMs - Date.parse(plannedCheckOut);
  return Number.isNaN(diff) ? 0 : Math.round(diff / 60_000);
}

export type LateNotice = { tone: "success" | "warn"; icon: IconName; title: string; body: string };

// Chỉ thông báo ước lượng để báo khách; số tiền phạt do hệ thống tính khi xác nhận, web không tự tính.
export function describeLateness(minutesLate: number): LateNotice {
  if (minutesLate > 0) {
    return {
      tone: "warn",
      icon: "timer",
      title: `Trễ ${minutesLate} phút so với giờ trả dự kiến`,
      body: "Phí trả muộn (nếu có) do hệ thống tính khi bạn xác nhận trả thú cưng.",
    };
  }
  return {
    tone: "success",
    icon: "check-circle",
    title: "Không tính phí trả muộn",
    body:
      minutesLate === 0
        ? "Đón đúng giờ trả dự kiến."
        : `Đón sớm ${-minutesLate} phút so với giờ trả dự kiến. Trả sớm không hoàn tiền.`,
  };
}

// "B1, mèo nhóm Vừa"
export function describeCage(cage: CheckOutCage) {
  return `${cage.code}, ${SPECIES_LABELS[cage.species].toLocaleLowerCase("vi-VN")} nhóm ${SIZE_GROUP_LABELS[cage.sizeGroup]}`;
}

// "18:00, 08/11"
export function formatReturnMoment(value: string) {
  return `${formatTime(value)}, ${formatShortDate(value)}`;
}

// "08/11, tiền mặt"; null khi khoản chưa có ngày thu lẫn phương thức.
export function describePaid(payment: Payment): string | null {
  const parts: string[] = [];
  if (payment.paidAt) parts.push(formatShortDate(payment.paidAt));
  if (payment.method) parts.push(PAYMENT_METHOD_LABELS[payment.method].toLocaleLowerCase("vi-VN"));
  return parts.length > 0 ? parts.join(", ") : null;
}

// Lịch Đang lưu trú có giờ trả dự kiến trong ngày todayKey.
export function isReturningOn(appointment: Appointment, todayKey: string) {
  return canCheckOut(appointment) && !!appointment.plannedCheckOut && getStoreDateKey(appointment.plannedCheckOut) === todayKey;
}

// Lịch Đang lưu trú có giờ trả dự kiến trong ngày todayKey, xếp theo giờ trả tăng dần.
export function selectTodayReturns<T extends ReturnListItem>(items: T[], todayKey: string): T[] {
  return items
    .filter(({ appointment }) => isReturningOn(appointment, todayKey))
    .sort((a, b) => Date.parse(a.appointment.plannedCheckOut ?? "") - Date.parse(b.appointment.plannedCheckOut ?? ""));
}

// Chuồng của lịch theo cageId; null khi lịch chưa gán chuồng hoặc danh sách chuồng chưa tải.
export function findCheckOutCage(cages: Cage[] | undefined, cageId: string | null | undefined): CheckOutCage | null {
  if (!cageId) return null;
  const cage = cages?.find((item) => item.cageId === cageId);
  return cage ? { code: cage.code, species: cage.species, sizeGroup: cage.sizeGroup } : null;
}

export function isPaymentNotDueError(error: unknown) {
  const { status, code } = toApiError(error);
  return status === 409 && code === "PAYMENT_NOT_DUE";
}

export const LATE_FEE_REQUIRED_TITLE = "Phát sinh phí trả muộn";
export const LATE_FEE_REQUIRED_BODY = "Hãy thu phí trả muộn ở màn Thanh toán, sau đó xác nhận trả thú cưng lần nữa.";

export function isConflictError(error: unknown) {
  return toApiError(error).status === 409;
}

export function isNotFoundError(error: unknown) {
  return toApiError(error).status === 404;
}
