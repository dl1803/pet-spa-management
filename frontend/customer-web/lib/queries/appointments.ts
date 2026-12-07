import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelAppointment,
  createHotelAppointment,
  createSpaAppointment,
  getAppointment,
  listAppointmentPhotos,
  listAppointments,
  respondCostConfirmation,
  type RespondCostConfirmationVariables,
} from "@/lib/api/endpoints/appointments";
import type { Appointment, AppointmentStatus, HotelBookingRequest, SpaBookingRequest } from "@/lib/api/types";
import { isCostConfirmationGoneError } from "@/lib/appointments";
import { hotelKeys } from "@/lib/queries/hotel";
import { petKeys } from "@/lib/queries/pets";
import { spaSlotKeys } from "@/lib/queries/spa-slots";

// pageSize lớn nhất backend nhận (ListAppointmentsQueryValidator: 1 đến 100).
const APPOINTMENTS_FETCH_PAGE_SIZE = 100;

export type AppointmentListFilter = {
  status?: AppointmentStatus;
  petId?: string;
};

export const appointmentKeys = {
  all: ["appointments"] as const,
  list: (filter: AppointmentListFilter) => ["appointments", "list", filter] as const,
  detail: (appointmentId: string) => ["appointments", "detail", appointmentId] as const,
  payments: (appointmentId: string) => ["appointments", "detail", appointmentId, "payments"] as const,
  photos: (appointmentId: string) => ["appointments", "detail", appointmentId, "photos"] as const,
};

// Tải lần lượt mọi trang rồi gộp. Gộp theo appointmentId để lịch mới tạo giữa hai lần tải không làm trùng dòng.
async function fetchAllAppointments(filter: AppointmentListFilter): Promise<Appointment[]> {
  const byId = new Map<string, Appointment>();
  for (let page = 1; ; page += 1) {
    const result = await listAppointments({ ...filter, page, pageSize: APPOINTMENTS_FETCH_PAGE_SIZE });
    for (const item of result.items) {
      byId.set(item.appointmentId, item);
    }
    if (result.items.length === 0 || page * APPOINTMENTS_FETCH_PAGE_SIZE >= result.total) break;
  }
  return [...byId.values()];
}

// GET /appointments. Tải đủ các trang để lọc theo nhóm trạng thái, sắp xếp theo giờ hẹn và chia trang ở web
// (UI-Screens G-06: API chỉ lọc một status mỗi lần và sắp theo ngày tạo).
export function useAppointments(filter: AppointmentListFilter = {}) {
  return useQuery({
    queryKey: appointmentKeys.list(filter),
    queryFn: () => fetchAllAppointments(filter),
  });
}

// GET /appointments/{appointmentId}. appointmentId là null, undefined hoặc rỗng thì không tải (dùng cho thẻ lịch không cần chi tiết).
export function useAppointment(appointmentId: string | null | undefined, watchProgress = false) {
  const isValidId = typeof appointmentId === "string" && appointmentId.trim().length > 0;
  return useQuery({
    queryKey: appointmentKeys.detail(appointmentId ?? ""),
    queryFn: isValidId ? () => getAppointment(appointmentId) : skipToken,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return watchProgress && (status === "Confirmed" || status === "Received" || status === "InProgress" || status === "InStay")
        ? 30_000 : false;
    },
  });
}

const PHOTOS_STALE_TIME_MS = 10 * 60 * 1000;

// GET /appointments/{appointmentId}/photos. URL ảnh ký của backend có hiệu lực 60 phút nên cache 10 phút để tránh
// gọi lại hàng loạt khi đổi tab hoặc chuyển thú cưng, nhưng vẫn đảm bảo URL luôn còn hạn.
// Không dùng placeholderData/initialData: ảnh phải luôn thuộc đúng lịch đang xem.
export function useAppointmentPhotos(appointmentId: string, { enabled }: { enabled: boolean }) {
  const isValidId = appointmentId.trim().length > 0;
  return useQuery({
    queryKey: appointmentKeys.photos(appointmentId),
    queryFn: () => listAppointmentPhotos(appointmentId),
    enabled: enabled && isValidId,
    staleTime: PHOTOS_STALE_TIME_MS,
  });
}

// POST /appointments/{appointmentId}/cancel.
// Tải lại dữ liệu cả khi lỗi, vì 409 nghĩa là lịch hẹn đã thay đổi.
export function useCancelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (appointmentId: string) => cancelAppointment(appointmentId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: appointmentKeys.all, refetchType: "all" });
      void queryClient.invalidateQueries({ queryKey: spaSlotKeys.all });
      void queryClient.invalidateQueries({ queryKey: hotelKeys.availabilityAll });
    },
  });
}

// POST /appointments/{appointmentId}/cost-confirmation/respond.
// Đồng ý làm đổi cân nặng và nhóm trong hồ sơ thú cưng; từ chối hủy lịch nên làm đổi mốc giờ và chỗ trống.
// Khi lỗi 404 hoặc 409 (yêu cầu đã hết hạn/thay đổi trạng thái) chỉ tải lại lịch hẹn, tránh gọi lại hàng loạt khi mất mạng.
export function useRespondCostConfirmation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: RespondCostConfirmationVariables) => respondCostConfirmation(variables),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appointmentKeys.all, refetchType: "all" });
      void queryClient.invalidateQueries({ queryKey: petKeys.all });
      void queryClient.invalidateQueries({ queryKey: spaSlotKeys.all });
      void queryClient.invalidateQueries({ queryKey: hotelKeys.availabilityAll });
    },
    onError: (error) => {
      if (isCostConfirmationGoneError(error)) {
        void queryClient.invalidateQueries({ queryKey: appointmentKeys.all, refetchType: "all" });
      }
    },
  });
}

// POST /appointments/spa. Tải lại mốc giờ khi hoàn tất (cả khi lỗi 409 SLOT_FULL) và tải lại danh sách lịch hẹn khi thành công.
// Không trả Promise để màn hình xử lý kết quả ngay, không chờ tải lại xong.
export function useCreateSpaAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: SpaBookingRequest) => createSpaAppointment(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: spaSlotKeys.all });
    },
  });
}

// POST /appointments/hotel. Tải lại chỗ trống khi hoàn tất (cả khi lỗi 409 NO_CAPACITY) và tải lại danh sách lịch hẹn khi thành công.
// Không trả Promise để màn hình xử lý kết quả ngay, không chờ tải lại xong.
export function useCreateHotelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: HotelBookingRequest) => createHotelAppointment(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: hotelKeys.availabilityAll });
    },
  });
}
