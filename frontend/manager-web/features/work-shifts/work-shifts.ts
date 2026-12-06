import { apiClient } from "@/lib/api/client";
import { readAllPages } from "@/lib/pagination";
import { listStaff } from "@/lib/api/endpoints/staff";
import { addDaysToDateKey, buildStoreDateTime, getStoreDateKey } from "@/lib/time";

export type Shift = { shiftId: string; staffId: string; shiftStart: string; shiftEnd: string };
export type ShiftInput = Omit<Shift, "shiftId">;

export function weekStart(raw: string | null, today: string) {
  const parsed = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(raw + "T00:00:00Z") : null;
  const day = parsed && Number.isFinite(parsed.valueOf()) && getStoreDateKey(parsed) === raw ? raw! : today;
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  return addDaysToDateKey(day, -((weekday + 6) % 7));
}

type ListPage<T> = { page: number; pageSize: number; total: number; items: T[] };
export async function loadSpaStaff() {
  const { items: staff } = await readAllPages((page) => listStaff({ page, pageSize: 100 }));
  return staff.filter((member) => member.isActive && member.staffRole === "SpaStaff");
}

export async function loadShifts(week: string, days = 7) {
  const from = buildStoreDateTime(week, "00:00");
  const to = buildStoreDateTime(addDaysToDateKey(week, days), "00:00");
  const { items } = await readAllPages(async (page) => {
    const { data } = await apiClient.get<ListPage<Shift>>("/work-shifts", { params: { from, to, page, pageSize: 100 } });
    return data;
  });
  return items;
}

export function validateShift(staffId: string, date: string, start: string, end: string, endDate = date) {
  if (!staffId) return "Vui lòng chọn nhân viên spa.";
  if (!date || !endDate || !start || !end) return "Vui lòng chọn ngày và nhập đủ giờ làm.";
  if (endDate < date || (endDate === date && end <= start)) return "Giờ kết thúc phải sau giờ bắt đầu.";
  return null;
}

export async function saveShift(shiftId: string | undefined, shift: ShiftInput) {
  if (!shiftId) await apiClient.post("/work-shifts", shift);
  else await apiClient.put(`/work-shifts/${encodeURIComponent(shiftId)}`, { shiftStart: shift.shiftStart, shiftEnd: shift.shiftEnd });
}

export async function deleteShift(shiftId: string) {
  await apiClient.delete(`/work-shifts/${encodeURIComponent(shiftId)}`);
}
