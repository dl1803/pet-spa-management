// MW-02 – Ghép dữ liệu API thật thành DashboardSnapshot (UI-Screens.md).
import type { Appointment, AppointmentDetail, Cage, Payment, Staff, WorkShift } from "@/lib/api/types";
import { getStoreDateKey } from "@/lib/time";
import type { DashboardSnapshot } from "./overview";

// MW-02 làm mới 60 giây một lần, chỉ khi tab đang hiển thị (Frontend-Architecture 5.1).
export const DASHBOARD_REFRESH_MS = 60_000;
// Lịch spa/lưu trú/khoản chưa thu trong ngày: một trang tối đa 100 dòng, không phân trang (Frontend-Conventions mục 8).
export const DASHBOARD_PAGE_SIZE = 100;

// Lọc ở web: giữ lịch spa có giờ bắt đầu thuộc ngày dayKey theo múi giờ cửa hàng.
export function keepStoreDay(items: Appointment[], dayKey: string): Appointment[] {
  return items.filter((item) => item.slotStart != null && getStoreDateKey(item.slotStart) === dayKey);
}

// Giữ lịch lưu trú có mốc nhận hoặc trả dự kiến thuộc ngày dayKey theo múi giờ cửa hàng.
export function keepHotelStoreDay(items: Appointment[], dayKey: string): Appointment[] {
  return items.filter(
    (item) =>
      (item.plannedCheckIn != null && getStoreDateKey(item.plannedCheckIn) === dayKey) ||
      (item.plannedCheckOut != null && getStoreDateKey(item.plannedCheckOut) === dayKey),
  );
}

// Nhân viên phân công và yêu cầu xác nhận chi phí chỉ có ở chi tiết lịch (UI-Screens G-05); lịch Chờ xác nhận chưa có nhân viên,
// lịch đã xong hoặc đã hủy không được vẽ.
export function needsDetail(appointment: Appointment): boolean {
  return appointment.status === "Confirmed" || appointment.status === "Received" || appointment.status === "InProgress";
}

export type LiveSnapshotInput = {
  now: string;
  staff: Staff[];
  shifts: WorkShift[];
  bufferMinutes: number;
  pendingCounts: { spa: number; hotel: number };
  spaItems: Appointment[];
  speciesByPet?: DashboardSnapshot["speciesByPet"];
  spaTodayTotal?: number;
  spaDateKey?: string;
  details: AppointmentDetail[];
  hotelAppointments: Appointment[];
  cages: Cage[];
  unpaidPayments: Payment[];
  unpaidSampleSize?: number;
};

export function buildLiveSnapshot(input: LiveSnapshotInput): DashboardSnapshot {
  const detailById = new Map(input.details.map((detail) => [detail.appointmentId, detail]));
  return {
    now: input.now,
    bufferMinutes: input.bufferMinutes,
    staff: input.staff,
    shifts: input.shifts,
    pendingCounts: input.pendingCounts,
    speciesByPet: input.speciesByPet,
    spaToday: input.spaItems.map((item) => detailById.get(item.appointmentId) ?? item),
    spaTodayTotal: input.spaTodayTotal,
    spaDateKey: input.spaDateKey,
    hotelAppointments: input.hotelAppointments,
    cages: input.cages,
    unpaidPayments: input.unpaidPayments,
    unpaidSampleSize: input.unpaidSampleSize,
  };
}
