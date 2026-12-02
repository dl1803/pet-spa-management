"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import {
  buildReceptionRows,
  loadReceptionAppointments,
  RECEPTION_LIST_REFETCH_MS,
} from "@/features/reception-appointments/list";
import { getAppointment } from "@/lib/api/endpoints/appointments";
import { getPet } from "@/lib/api/endpoints/pets";
import { isForbiddenError } from "@/lib/api/errors";
import type { AppointmentDetail, Pet } from "@/lib/api/types";
import { appointmentKeys } from "@/lib/queries/appointments";
import { useCageCodes } from "@/lib/queries/cages";
import { petKeys } from "@/lib/queries/pets";

// Lịch hẹn toàn cửa hàng của một ngày cho Lễ tân.
// Danh sách: tải các trang theo ngày, ghép mã chuồng khi có cageId.
// Thú cưng (loài, giống): GET /pets/{id} cho các thú cưng của lịch trong ngày.
// Nhân viên: GET /appointments/{id} cho lịch spa đã được xếp nhân viên (lịch Chờ xác nhận chưa có).
export function useReceptionAppointments(dateKey: string) {
  const list = useQuery({
    queryKey: [...appointmentKeys.all, "reception-day", dateKey],
    queryFn: () => loadReceptionAppointments(dateKey),
    refetchInterval: RECEPTION_LIST_REFETCH_MS,
  });
  const dayAppointments = list.data ?? [];
  const cageCodes = useCageCodes(dayAppointments.map(({ cageId }) => cageId));

  const petIds = [...new Set(dayAppointments.map((appointment) => appointment.petId))];
  const petQueries = useQueries({
    queries: petIds.map((petId) => ({ queryKey: petKeys.detail(petId), queryFn: () => getPet(petId) })),
  });

  const staffAppointmentIds = dayAppointments
    .filter((appointment) => appointment.type === "Spa" && appointment.status !== "Pending")
    .map((appointment) => appointment.appointmentId);
  const detailQueries = useQueries({
    queries: staffAppointmentIds.map((appointmentId) => ({
      queryKey: appointmentKeys.detail(appointmentId),
      queryFn: () => getAppointment(appointmentId),
    })),
  });

  const pets = new Map<string, Pet>();
  petQueries.forEach((query, index) => {
    if (query.data) pets.set(petIds[index], query.data);
  });
  const details = new Map<string, AppointmentDetail>();
  detailQueries.forEach((query, index) => {
    if (query.data) details.set(staffAppointmentIds[index], query.data);
  });

  return {
    rows: buildReceptionRows(dayAppointments, pets, details, cageCodes),
    hasData: list.data !== undefined,
    isPending: list.isPending,
    isFetching: list.isFetching,
    isForbidden: isForbiddenError(list.error),
    error: list.error,
    retry: () => void list.refetch(),
  };
}
