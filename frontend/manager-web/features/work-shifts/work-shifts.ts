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
