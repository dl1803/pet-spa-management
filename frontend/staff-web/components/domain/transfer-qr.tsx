import { QRCodeSVG } from "qrcode.react";
import { formatMoney } from "@/lib/format";
import { buildTransfer } from "@/lib/transfer";

export function TransferQr({ appointmentId, amount }: { appointmentId: string; amount: number }) {
  const transfer = buildTransfer(appointmentId, amount);
  if (!transfer) return <p role="alert">Không thể tạo mã QR. Vui lòng kiểm tra lại khoản thanh toán.</p>;

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-line bg-white p-3">
      <QRCodeSVG
        value={transfer.qr}
        size={216}
        marginSize={4}
        level="M"
        className="h-auto max-w-full"
        role="img"
        title="VietQR chuyển khoản đến ví MoMo của NGUYEN PHI LONG"
      />
      <dl className="grid min-w-0 max-w-44 flex-1 basis-36 gap-2.5 text-sm">
        <div>
          <dt className="text-xs text-muted">Chủ tài khoản</dt>
          <dd className="font-semibold">NGUYEN PHI LONG</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Số tài khoản MoMo</dt>
          <dd className="font-semibold tabular-nums">0976064570</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Nội dung chuyển khoản</dt>
          <dd className="font-semibold tracking-wide">{transfer.content}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Số tiền</dt>
          <dd className="text-xl font-semibold tabular-nums">{formatMoney(amount)}</dd>
        </div>
      </dl>
    </div>
  );
}
