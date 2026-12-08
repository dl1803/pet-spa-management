import { readAllPages } from "@/lib/pagination";
import { updateVisit, type VisitAction } from "@/lib/api/endpoints/appointments";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelAppointment,
  completeAppointment,
  confirmPendingAppointment,
  getAppointment,
  getHotelSuggestions,
  getSuggestions,
  listAppointments,
  listPhotos,
  rejectPendingAppointment,
  startAppointment,
  updateAppointment,
  type ListAppointmentsParams,
} from "@/lib/api/endpoints/appointments";
import type {
  Appointment,
  AppointmentType,
  CancelRequest,
  ConfirmHotelRequest,
  ConfirmSpaRequest,
  UpdateAppointmentRequest,
} from "@/lib/api/types";

export const appointmentKeys = {
  all: ["appointments"] as const,
  list: (params: ListAppointmentsParams) => ["appointments", "list", params] as const,
  detail: (appointmentId: string) => ["appointments", "detail", appointmentId] as const,
  suggestions: (appointmentId: string, version?: string) =>
    ["appointments", "detail", appointmentId, "suggestions", ...(version ? [version] : [])] as const,
  photos: (appointmentId: string) => ["appointments", "detail", appointmentId, "photos"] as const,
  dashboardSpaToday: ["appointments", "dashboard", "spa-today"] as const,
  dashboardHotelToday: ["appointments", "dashboard", "hotel-today"] as const,
  dashboardPendingCount: (type: AppointmentType) => ["appointments", "dashboard", "pending-count", type] as const,
  pendingTotal: ["appointments", "pending-total"] as const,
};

export const PENDING_COUNT_REFRESH_MS = 60_000;

// Khung trang vùng C (UI-Screens 2.1): huy hiệu số lịch Chờ xác nhận ở thanh bên, làm mới 60 giây/lần.
export function usePendingCount(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: appointmentKeys.pendingTotal,
    queryFn: () => listAppointments({ status: "Pending", page: 1, pageSize: 1 }),
    select: (page) => page.total,
    enabled: options?.enabled,
    refetchInterval: PENDING_COUNT_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
}

// MW-04 vùng 2: tối đa 50 lịch Chờ xác nhận một lần (UI-Screens), không phân trang trên giao diện.
export const PENDING_PAGE_SIZE = 50;

const PENDING_PARAMS: ListAppointmentsParams = { status: "Pending", page: 1, pageSize: PENDING_PAGE_SIZE };
const PENDING_POLLING = { refetchInterval: 15_000, refetchIntervalInBackground: false } as const;

export function useAppointments(params: ListAppointmentsParams) {
  return useQuery({
    queryKey: appointmentKeys.list(params),
    queryFn: () => listAppointments(params),
  });
}

export function usePendingAppointments() {
  return useQuery({
    queryKey: appointmentKeys.list(PENDING_PARAMS),
    queryFn: () => readAllPages((page) => listAppointments({ ...PENDING_PARAMS, page })),
    ...PENDING_POLLING,
  });
}

// MW-04 vùng 5: đề xuất nhân viên spa của một lịch Chờ xác nhận.
export function useSpaSuggestions(appointmentId: string, version: string) {
  return useQuery({
    queryKey: appointmentKeys.suggestions(appointmentId, version),
    queryFn: () => getSuggestions(appointmentId),
    ...PENDING_POLLING,
  });
}

// MW-04 vùng 8: đề xuất chuồng của một lịch lưu trú Chờ xác nhận. Cùng khóa với đề xuất spa vì cùng một đường dẫn và một mã lịch chỉ thuộc một loại.
export function useHotelSuggestions(appointmentId: string, version: string) {
  return useQuery({
    queryKey: appointmentKeys.suggestions(appointmentId, version),
    queryFn: () => getHotelSuggestions(appointmentId),
    ...PENDING_POLLING,
  });
}

// Chỉ tải đề xuất đang mở. Backend chỉ trả đề xuất khi lịch còn Chờ xác nhận.
export function useRefreshAppointments() {
  const queryClient = useQueryClient();
  return (processedId?: string) => Promise.all([
    queryClient.invalidateQueries({
      queryKey: appointmentKeys.all,
      refetchType: "all",
      predicate: (query) => query.queryKey[3] !== "suggestions" || (query.isActive() && query.queryKey[2] !== processedId),
    }),
    ...[["cages"], ["payments"], ["hotel-availability"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ]);
}

// Tải lại chạy nền để cập nhật danh sách mà không chặn thông báo thành công.
export function useConfirmAppointment() {
  const refreshAppointments = useRefreshAppointments();
  return useMutation({
    mutationFn: ({ appointment, request }: { appointment: Appointment; request: ConfirmSpaRequest | ConfirmHotelRequest }) =>
      confirmPendingAppointment(appointment, request),
    onSettled: (_data, error, { appointment }) => {
      void refreshAppointments(error ? undefined : appointment.appointmentId);
    },
  });
}

export function useRejectAppointment() {
  const refreshAppointments = useRefreshAppointments();
  return useMutation({
    mutationFn: rejectPendingAppointment,
    onSettled: (_data, error, appointment) => {
      void refreshAppointments(error ? undefined : appointment.appointmentId);
    },
  });
}

// MW-05: chi tiết một lịch hẹn thật.
export function useAppointment(appointmentId: string, enabled = true, pollPending = false) {
  return useQuery({
    queryKey: appointmentKeys.detail(appointmentId),
    queryFn: () => getAppointment(appointmentId),
    enabled,
    refetchInterval: pollPending ? PENDING_POLLING.refetchInterval : (query) => {
      const status = query.state.data?.status;
      return status === "Confirmed" || status === "Received" || status === "InProgress" || status === "InStay" ? 30_000 : false;
    },
    refetchIntervalInBackground: false,
  });
}

// MW-05 vùng 4: ảnh minh chứng của một lịch spa (chỉ xem). URL ảnh sống 60 phút nên không đặt staleTime dài:
// mở lại hoặc quay lại tab sẽ tải URL mới.
export function useAppointmentPhotos(appointmentId: string, enabled = true) {
  return useQuery({
    queryKey: appointmentKeys.photos(appointmentId),
    queryFn: () => listPhotos(appointmentId),
    enabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

// Tải lại cả khi lỗi: 404/409 nghĩa là lịch đã đổi (Frontend-Architecture 5.1).
export function useUpdateAppointment() {
  const refreshAppointments = useRefreshAppointments();
  return useMutation({
    mutationFn: (params: { appointmentId: string; request: UpdateAppointmentRequest }) =>
      updateAppointment(params.appointmentId, params.request),
    onSettled: () => {
      void refreshAppointments();
    },
  });
}

export function useCancelAppointment() {
  const refreshAppointments = useRefreshAppointments();
  return useMutation({
    mutationFn: (params: { appointmentId: string; request: CancelRequest }) =>
      cancelAppointment(params.appointmentId, params.request),
    onSettled: () => {
      void refreshAppointments();
    },
  });
}

// MW-05 vùng 7: Bắt đầu thực hiện / Chuyển sang Hoàn tất. Tải lại cả khi lỗi và chờ tải xong các truy vấn đang hiển thị
// (chi tiết, ảnh) để thẻ không còn nút của bước cũ khi mutation kết thúc; truy vấn không hiển thị chỉ bị đánh dấu cũ.
export function useStartAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (appointmentId: string) => startAppointment(appointmentId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: appointmentKeys.all }),
  });
}

export function useCompleteAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (appointmentId: string) => completeAppointment(appointmentId),
    onSettled: () => Promise.all([appointmentKeys.all, ["payments"]].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}


export function useUpdateVisit(appointmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: VisitAction) => updateVisit(appointmentId, action),
    onSettled: () => Promise.all(
      [appointmentKeys.all, ["payments"], ["cages"], ["pets"]].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    ),
  });
}
