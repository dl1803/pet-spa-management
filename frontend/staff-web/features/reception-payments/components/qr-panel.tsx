import type { UseFormRegisterReturn } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { MoneyField } from "@/features/reception-payments/components/money-field";
import { getTransferContent } from "@/features/reception-payments/payment";

type QrPanelProps = {
  appointmentId: string;
  receivedId: string;
  confirmId: string;
  receivedRegistration: UseFormRegisterReturn;
  confirmRegistration: UseFormRegisterReturn;
  error?: string;
};

// Vùng 8: thông tin chuyển khoản, số tiền đã nhận và ô xác nhận đã kiểm tra tiền vào tài khoản cửa hàng.
export function QrPanel({ appointmentId, receivedId, confirmId, receivedRegistration, confirmRegistration, error }: QrPanelProps) {
  return (
    <div className="flex flex-wrap items-start gap-5 rounded-xl border border-line px-4 py-4">
      <Alert tone="neutral" className="basis-full">
        Dùng mã QR chính thức của cửa hàng tại quầy. Chỉ ghi nhận sau khi đã thấy tiền vào tài khoản.
      </Alert>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <dl className="flex items-baseline justify-between gap-4 text-sm">
          <dt className="text-muted">Nội dung chuyển khoản</dt>
          <dd className="text-right font-semibold">{getTransferContent(appointmentId)}</dd>
        </dl>
        <MoneyField id={receivedId} label="Số tiền đã nhận" registration={receivedRegistration} error={error} />
        <label htmlFor={confirmId} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <input id={confirmId} type="checkbox" className="size-[18px] shrink-0 cursor-pointer accent-lagoon" {...confirmRegistration} />
          Đã kiểm tra tiền vào tài khoản cửa hàng
        </label>
      </div>
    </div>
  );
}
