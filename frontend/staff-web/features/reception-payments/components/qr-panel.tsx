import type { UseFormRegisterReturn } from "react-hook-form";
import { TransferQr } from "@/components/domain/transfer-qr";

type QrPanelProps = {
  appointmentId: string;
  amount: number;
  confirmId: string;
  confirmRegistration: UseFormRegisterReturn;
};

export function QrPanel({ appointmentId, amount, confirmId, confirmRegistration }: QrPanelProps) {
  return (
    <div>
      <TransferQr appointmentId={appointmentId} amount={amount} />
      <label htmlFor={confirmId} className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
        <input id={confirmId} type="checkbox" className="size-[18px] shrink-0 cursor-pointer accent-lagoon" {...confirmRegistration} />
        Đã kiểm tra tiền vào tài khoản cửa hàng
      </label>
    </div>
  );
}
