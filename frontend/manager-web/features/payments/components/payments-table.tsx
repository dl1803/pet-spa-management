import Link from "next/link";
import { PaymentBadge } from "@/components/domain/payment-badge";
import { Button } from "@/components/ui/button";
import { formatAppointmentCode, formatMoney } from "@/lib/format";
import { PAYMENT_KIND_LABELS } from "@/lib/labels";
import { ROUTES } from "@/lib/routes";
import { isOutstanding, isUnpaidStay } from "../collection";
import { describeParties, describeRecord, type PaymentRow } from "../list";

type PaymentsTableProps = {
  rows: PaymentRow[];
  confirmedStays: ReadonlySet<string> | undefined;
  onRecord: (row: PaymentRow) => void;
};

const headerClass = "px-4 py-3 text-xs font-semibold text-muted";

// MW-10 vùng 3 – Bảng khoản thanh toán (UI-Screens.md). Số tiền và trạng thái lấy nguyên từ server (`amount`, `status`).
export function PaymentsTable({ rows, confirmedStays, onRecord }: PaymentsTableProps) {
  return (
    <div className="relative overflow-x-auto" role="region" aria-label="Bảng thanh toán" tabIndex={0}>
      <table className="w-full min-w-[820px] border-collapse">
        <thead className="text-left bg-oat">
          <tr>
            <th scope="col" className={headerClass}>Lịch hẹn</th>
            <th scope="col" className={headerClass}>Khoản</th>
            <th scope="col" className={`${headerClass} text-right`}>Số tiền</th>
            <th scope="col" className={headerClass}>Trạng thái</th>
            <th scope="col" className={headerClass}>Ghi nhận</th>
            <th scope="col" className={`${headerClass} text-center`}><span className="sr-only">Thao tác</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const code = formatAppointmentCode(row.appointmentId);
            const parties = describeParties(row);
            const record = describeRecord(row);
            return (
              <tr key={row.paymentId} className="border-t border-line-soft align-middle hover:bg-lagoon-25">
                <td className="px-4 py-3">
                  <div className="font-semibold tabular-nums">{code}</div>
                  {parties && <div className="text-xs text-muted">{parties}</div>}
                </td>
                <td className="px-4 py-3">{PAYMENT_KIND_LABELS[row.kind]}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatMoney(row.amount)}</td>
                <td className="px-4 py-3"><PaymentBadge status={row.status} /></td>
                <td className="px-4 py-3">
                  {record ? (
                    <>
                      <div className="font-semibold">{record.method}</div>
                      {record.detail && <div className="text-xs text-muted tabular-nums">{record.detail}</div>}
                    </>
                  ) : (
                    <span className="text-muted">–</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-center">
                    {isOutstanding(row, confirmedStays) && (
                      <Button variant="secondary" size="sm" aria-label={`Ghi nhận thanh toán ${code}`} onClick={() => onRecord(row)}>
                        Ghi nhận
                      </Button>
                    )}
                    {isUnpaidStay(row) && !confirmedStays?.has(row.appointmentId) && (
                      <div className="max-w-52 text-center text-xs text-muted">
                        {confirmedStays ? "Chỉ thu khi lịch lưu trú ở trạng thái Đã xác nhận." : "Chưa xác minh trạng thái lịch."}
                        {" "}<Link className="underline" href={ROUTES.appointmentDetail(row.appointmentId)}>Xem lịch</Link>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
