"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { QRCodeSVG } from "qrcode.react";
import { formatMoney } from "@/lib/format";
import { buildTransfer } from "@/lib/transfer";

function CopyValue({ label, value, display = value }: { label: string; value: string; display?: string }) {
  const [feedback, setFeedback] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("Đã sao chép");
    } catch {
      setFeedback("Hãy chọn và sao chép thủ công.");
    }
  }
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-x-2 font-semibold tabular-nums">
        <span className="select-all">{display}</span>
        <button type="button" className="grid size-8 place-items-center rounded-full text-lagoon hover:bg-lagoon-50"
          aria-label={`Sao chép ${label.toLowerCase()}`} title="Sao chép" onClick={copy} onBlur={() => setFeedback("")}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7">
            <rect x="8" y="8" width="13" height="13" rx="3" />
            <path d="M15 5V4a1 1 0 0 0-1-1H6a3 3 0 0 0-3 3v8a1 1 0 0 0 1 1h1" />
          </svg>
        </button>
        <span role="status" className="basis-full text-xs font-normal text-muted">{feedback}</span>
      </dd>
    </div>
  );
}

export function TransferQr({ appointmentId, amount }: { appointmentId: string; amount: number }) {
  const svg = useRef<SVGSVGElement>(null);
  const [failed, setFailed] = useState(false);
  const transfer = buildTransfer(appointmentId, amount);
  if (!transfer) return <p role="alert">Không thể tạo mã QR. Vui lòng kiểm tra lại khoản thanh toán.</p>;

  async function download(content: string) {
    if (!svg.current) return;
    setFailed(false);
    try {
      const image = new Image();
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg.current));
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 864;
      const context = canvas.getContext("2d");
      if (!context) throw new Error();
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, 864, 864);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `VietQR-${content}-${amount}.png`;
      link.click();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 bg-white p-3">
      <QRCodeSVG
        ref={svg}
        value={transfer.qr}
        size={216}
        marginSize={4}
        level="M"
        className="h-auto max-w-full"
        role="img"
        title="VietQR chuyển khoản đến ví MoMo của NGUYEN PHI LONG"
      />
      <dl className="grid min-w-0 max-w-52 flex-1 basis-40 gap-2.5 text-sm">
        <div>
          <dt className="text-xs text-muted">Chủ tài khoản</dt>
          <dd className="font-semibold">NGUYEN PHI LONG</dd>
        </div>
        <CopyValue label="Số tài khoản MoMo" value="0976064570" />
        <CopyValue label="Nội dung chuyển khoản" value={transfer.content} />
        <CopyValue label="Số tiền" value={String(amount)} display={formatMoney(amount)} />
      </dl>
      <div className="basis-full text-center">
        <Button size="sm" variant="secondary" onClick={() => void download(transfer.content)}>Tải mã QR</Button>
        {failed && <p role="alert" className="mt-2 text-sm">Không tải được mã. Vui lòng chụp màn hình mã QR.</p>}
      </div>
    </div>
  );
}
