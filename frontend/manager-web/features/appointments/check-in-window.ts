import type { AppointmentDetail } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/format";

export function checkInHold(appointment: AppointmentDetail, now: number, holdMinutes: number | undefined) {
  const start = appointment.type === "Spa" ? appointment.slotStart : appointment.plannedCheckIn;
  if (!start || !Number.isFinite(Date.parse(start))) return "Chưa xác định được giờ hẹn.";
  const earliest = Date.parse(start) - 60 * 60_000;
  if (now < earliest) {
    const when = new Date(earliest).toISOString();
    return "Có thể tiếp nhận từ " + formatTime(when) + " · " + formatDate(when) + ".";
  }
  if (holdMinutes == null) return "Cần tải thời gian giữ chỗ để kiểm tra giờ tiếp nhận.";
  if (now > Date.parse(start) + holdMinutes * 60_000) return "Lịch đã quá thời gian giữ chỗ để tiếp nhận.";
  return null;
}
