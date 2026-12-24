import { readAllPages } from "@/lib/pagination";
import { listStaff } from "@/lib/api/endpoints/staff";
import { listWorkShifts } from "@/lib/api/endpoints/management-settings";
import { addDaysToDateKey, buildStoreDateTime, getStoreDateKey } from "@/lib/time";
import type { WorkShift } from "@/lib/api/types";

export type Shift = WorkShift;

export function weekStart(raw: string | null, today: string) {
  const parsed = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && raw >= "1001-01-01" && raw <= "9998-12-31"
    ? new Date(raw + "T00:00:00Z") : null;
  const day = parsed && Number.isFinite(parsed.valueOf()) && getStoreDateKey(parsed) === raw ? raw! : today;
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  return addDaysToDateKey(day, -((weekday + 6) % 7));
}

export async function loadSpaStaff(signal?: AbortSignal) {
  const { items: staff } = await readAllPages((page) => listStaff({ page, pageSize: 100 }, signal));
  return staff.filter((member) => member.isActive && member.staffRole === "SpaStaff");
}

export async function loadShifts(week: string, days = 7, signal?: AbortSignal) {
  const from = buildStoreDateTime(week, "00:00");
  const to = buildStoreDateTime(addDaysToDateKey(week, days), "00:00");
  return listWorkShifts(from, to, signal);
}

export function validateShift(staffId: string, date: string, start: string, end: string, endDate = date) {
  if (!staffId) return "Vui lòng chọn nhân viên spa.";
  if (!date || !endDate || !start || !end) return "Vui lòng chọn ngày và nhập đủ giờ làm.";
  if (endDate < date || (endDate === date && end <= start)) return "Giờ kết thúc phải sau giờ bắt đầu.";
  return null;
}

// Chỉ sao chép ca bắt đầu trong tuần nguồn. Giữ nguyên độ dài cả ca qua đêm.
export function planShiftCopies(week: string, source: Shift[], target: Shift[], active: Set<string>) {
  const from = Date.parse(buildStoreDateTime(week, "00:00"));
  const sevenDays = 7 * 86_400_000;
  return source.flatMap((shift) => {
    const start = Date.parse(shift.shiftStart) + sevenDays;
    const end = Date.parse(shift.shiftEnd) + sevenDays;
    if (start < from || start >= from + sevenDays) return [];
    const overlaps = target.some((item) => item.staffId === shift.staffId
      && Date.parse(item.shiftStart) < end && Date.parse(item.shiftEnd) > start);
    return [{
      sourceId: shift.shiftId,
      staffId: shift.staffId,
      shiftStart: new Date(start).toISOString(),
      shiftEnd: new Date(end).toISOString(),
      skip: !active.has(shift.staffId) ? "Đã ngừng làm" : overlaps ? "Trùng ca" : null,
    }];
  });
}
