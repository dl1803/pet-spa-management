import type { ListAppointmentsParams } from "@/lib/api/endpoints/appointments";
import type { Appointment, AppointmentStatus } from "@/lib/api/types";
import { getStoreDateKey } from "@/lib/time";

// pageSize lớn nhất backend nhận (ListAppointmentsQueryValidator: 1 đến 100).
export const SPA_LIST_PAGE_SIZE = 100;
// SW-02: làm mới danh sách 60 giây một lần (Frontend-Architecture 5.1).
export const SPA_LIST_REFETCH_MS = 60_000;
// Phiếu "Sắp tới" rút gọn: chỉ hiện số lịch gần nhất này để giới hạn số lời gọi chi tiết.
export const UPCOMING_LIMIT = 20;

export function buildSpaListParams(todayKey: string): ListAppointmentsParams {
  return { type: "Spa", date: todayKey, pageSize: SPA_LIST_PAGE_SIZE };
}

export type SpaAppointmentGroups = {
  today: Appointment[];
  upcoming: Appointment[];
  // Số lịch sắp tới vượt UPCOMING_LIMIT nên chưa hiển thị.
  hiddenUpcoming: number;
};

function bySlotStart(a: Appointment, b: Appointment) {
  const diff = Date.parse(a.slotStart ?? "") - Date.parse(b.slotStart ?? "");
  return diff !== 0 ? diff : a.appointmentId.localeCompare(b.appointmentId);
}

export function groupSpaAppointments(lists: readonly (readonly Appointment[])[], todayKey: string): SpaAppointmentGroups {
  const byId = new Map<string, Appointment>();
  for (const list of lists) {
    for (const appointment of list) byId.set(appointment.appointmentId, appointment);
  }

  const today: Appointment[] = [];
  const upcoming: Appointment[] = [];
  for (const appointment of byId.values()) {
    if (appointment.type !== "Spa" || !appointment.slotStart) continue;
    const dayKey = getStoreDateKey(appointment.slotStart);
    if (dayKey === todayKey) today.push(appointment);
    else if (dayKey > todayKey && appointment.status === "Confirmed") upcoming.push(appointment);
  }

  today.sort(bySlotStart);
  upcoming.sort(bySlotStart);
  return {
    today,
    upcoming: upcoming.slice(0, UPCOMING_LIMIT),
    hiddenUpcoming: Math.max(0, upcoming.length - UPCOMING_LIMIT),
  };
}

// SW-02: "Mở" cho lịch Đã tiếp nhận / Đang thực hiện, các lịch còn lại "Xem".
export function canOpenExecution(status: AppointmentStatus) {
  return status === "Received" || status === "InProgress";
}
