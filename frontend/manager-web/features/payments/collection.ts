import { getAppointment } from "@/lib/api/endpoints/appointments";
import { listAppointmentPayments } from "@/lib/api/endpoints/payments";
import type { AppointmentDetail, Payment } from "@/lib/api/types";

export function isUnpaidStay(payment: Payment) {
  return payment.status === "Unpaid" && payment.kind === "Stay";
}

// Khoản lưu trú có thể vẫn còn trong sổ thanh toán sau khi lịch đã hủy.
export function isOutstanding(payment: Payment, confirmedStays: ReadonlySet<string> | undefined) {
  return payment.status === "Unpaid" && (!isUnpaidStay(payment) || confirmedStays?.has(payment.appointmentId) === true);
}

export function collectionHold(payment: Payment, appointment: AppointmentDetail): string | null {
  if (appointment.status === "Cancelled") return "Lịch đã hủy. Khoản này không thể thu.";
  if (isUnpaidStay(payment) && appointment.pendingCostConfirmation?.status === "Pending") {
    return "Vui lòng chờ xác nhận chi phí trước khi thu tiền lưu trú.";
  }
  const dueStatus = { Spa: "Completed", Stay: "Confirmed", LateFee: "InStay" } as const;
  return appointment.status === dueStatus[payment.kind] ? null : "Lịch không còn ở bước thu khoản này.";
}

export async function checkCounterPayment(selected: Payment): Promise<string | null> {
  const [appointment, payments] = await Promise.all([
    getAppointment(selected.appointmentId),
    listAppointmentPayments(selected.appointmentId),
  ]);
  const hold = collectionHold(selected, appointment);
  if (hold) return hold;
  const current = payments.find((payment) => payment.paymentId === selected.paymentId);
  return current?.status === "Unpaid" && current.amount === selected.amount ? null
    : "Khoản thanh toán đã thay đổi. Vui lòng kiểm tra lại trước khi thu.";
}
