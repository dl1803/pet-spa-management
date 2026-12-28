import { formatAppointmentCode, formatDate, formatTime } from "@/lib/format";
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/labels";
import type { PaymentRow } from "./list";

export function paymentSheet(rows: PaymentRow[]) {
  return [
    ["Lịch hẹn", "Khoản", "Số tiền (đ)", "Trạng thái", "Phương thức", "Ngày thu", "Giờ thu", "Mã thanh toán"],
    ...rows.map((p) => [
      formatAppointmentCode(p.appointmentId), PAYMENT_KIND_LABELS[p.kind], p.amount,
      PAYMENT_STATUS_LABELS[p.status], p.method ? PAYMENT_METHOD_LABELS[p.method] : "",
      p.paidAt ? formatDate(p.paidAt) : "", p.paidAt ? formatTime(p.paidAt) : "", p.paymentId,
    ]),
  ];
}

export async function exportPayments(rows: PaymentRow[], page: number) {
  const { utils, writeFileXLSX } = await import("@e965/xlsx");
  const sheet = utils.aoa_to_sheet(paymentSheet(rows));
  sheet["!cols"] = [17, 21, 16, 21, 23, 15, 12, 40].map((wch) => ({ wch }));
  sheet["!autofilter"] = { ref: sheet["!ref"]! };
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, `Thanh toán trang ${page}`);
  writeFileXLSX(book, `thanh-toan-trang-${page}.xlsx`);
}
