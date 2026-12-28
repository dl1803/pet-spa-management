"use client";

import { useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import type { Payment } from "@/lib/api/types";
import { formatAppointmentCode, formatDayAndTime, formatMoney } from "@/lib/format";
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/labels";

export function ReceiptButton({ payment, petName }: { payment: Payment; petName: string }) {
  const [printing, setPrinting] = useState(false);
  if (payment.status !== "Paid") return null;

  function printReceipt() {
    flushSync(() => setPrinting(true));
    try {
      window.print();
    } finally {
      setPrinting(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={printReceipt}>In / Lưu PDF</Button>
      {printing && createPortal(
        <article className="payment-receipt mx-auto max-w-xl p-6 text-black">
          <p>Spa thú cưng</p>
          <h1 className="my-5 text-2xl">Biên nhận thanh toán</h1>
          <p>{formatAppointmentCode(payment.appointmentId)} · {petName}</p>
          <p className="mt-2">Mã thanh toán {payment.paymentId}</p>
          {payment.paidAt && <p>Thời điểm thu {formatDayAndTime(payment.paidAt)}</p>}
          {payment.method && <p>Phương thức {PAYMENT_METHOD_LABELS[payment.method]}</p>}
          <div className="my-5 flex justify-between gap-3 border-y py-4 text-lg font-semibold">
            <span>{PAYMENT_KIND_LABELS[payment.kind]}</span>
            <span>{formatMoney(payment.amount)}</span>
          </div>
          <p>Đã thanh toán</p>
        </article>,
        document.body,
      )}
    </>
  );
}
