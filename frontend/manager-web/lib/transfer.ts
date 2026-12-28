import { formatAppointmentCode } from "@/lib/format";

// Đích nhận NAPAS và mã tham chiếu lấy nguyên từ VietQR của ví MoMo.
const recipient = "0010A000000727013300069710250119PSP26048155000005300208QRIBFTTA";
const reference = "MOMOW2W12289513";

export function getTransferContent(appointmentId: string) {
  return formatAppointmentCode(appointmentId).replace("-", "");
}

export function isTransferAmount(amount: number) {
  return Number.isSafeInteger(amount) && amount > 0 && amount < 1_000_000_000_000;
}

function field(id: string, value: string) {
  return id + String(value.length).padStart(2, "0") + value;
}

// CRC-16/CCITT-FALSE tính đến hết phần đầu trường 63.
function checksum(payload: string) {
  let crc = 0xffff;
  for (const char of payload) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildTransfer(appointmentId: string, amount: number) {
  if (!isTransferAmount(amount) || !/^[a-f0-9]{8}(-|$)/i.test(appointmentId)) return null;
  const content = getTransferContent(appointmentId);

  const extra = field("05", reference) + field("08", content);
  const payload = "000201010212" + field("38", recipient) + "5303704"
    + field("54", String(amount)) + "5802VN" + field("62", extra) + "6304";
  return { content, qr: payload + checksum(payload) };
}
