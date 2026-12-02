import type { Appointment, AppointmentStatus, AppointmentType, CancelReason } from "@/lib/api/types";
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_TYPE_LABELS } from "@/lib/labels";
import { parsePage } from "@/lib/pagination";
import { ROUTES, withQuery } from "@/lib/routes";

export const APPOINTMENT_PAGE_SIZE = 20;
export const MIN_APPOINTMENT_DATE = "2000-01-01";
export const MAX_APPOINTMENT_DATE = "2100-12-31";
const MAX_APPOINTMENT_PAGE = Math.floor(2_147_483_647 / APPOINTMENT_PAGE_SIZE) + 1;

export const APPOINTMENT_TYPES = Object.keys(APPOINTMENT_TYPE_LABELS) as AppointmentType[];
export const APPOINTMENT_STATUSES = Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[];

export const CANCEL_REASON_LABELS: Record<CancelReason, string> = {
  CustomerCancelled: "Khách đã hủy lịch",
  StoreUnable: "Cửa hàng không thể đáp ứng",
  CustomerBeyondDeadline: "Khách yêu cầu hủy ngoài hạn",
  NoShow: "Khách không đến",
  CostNotConfirmed: "Khách chưa xác nhận chi phí",
};

export function parseAppointmentDate(value: string | null): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  if (value < MIN_APPOINTMENT_DATE || value > MAX_APPOINTMENT_DATE) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

export function readAppointmentFilters(params: Pick<URLSearchParams, "get">) {
  const type = params.get("type");
  const status = params.get("status");
  const page = parsePage(params.get("page"));
  return {
    type: APPOINTMENT_TYPES.find((option) => option === type),
    status: APPOINTMENT_STATUSES.find((option) => option === status),
    date: parseAppointmentDate(params.get("date")),
    page: page <= MAX_APPOINTMENT_PAGE ? page : 1,
  };
}

export type AppointmentFilters = ReturnType<typeof readAppointmentFilters>;

export function appointmentsHref({ page, ...filters }: AppointmentFilters) {
  return withQuery(ROUTES.appointments, { ...filters, page: page > 1 ? page : undefined });
}

export function appointmentListReturnHref(listSearch?: string) {
  return appointmentsHref(readAppointmentFilters(new URLSearchParams(listSearch)));
}

export function needsAppointmentDetail({ type, status }: Appointment) {
  if (type === "Hotel") return status === "Confirmed";
  return status === "Confirmed" || status === "Received" || status === "InProgress" || status === "Completed";
}

export function mayHaveAppointmentPayments({ type, status }: Appointment) {
  return status === "Completed" || (type === "Hotel" && (status === "Confirmed" || status === "InStay"));
}
