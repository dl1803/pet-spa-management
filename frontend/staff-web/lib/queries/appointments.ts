import { skipToken, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  checkInAppointment,
  checkInHotelAppointment,
  checkOutAppointment,
  completeAppointment,
  createHotelAppointment,
  createSpaAppointment,
  getAppointment,
  listAppointments,
  listPhotos,
  markServiceDone,
  respondCostConfirmation,
  startAppointment,
  uploadPhoto,
  weightCheckAppointment,
  type ListAppointmentsParams,
} from "@/lib/api/endpoints/appointments";
import { toApiError } from "@/lib/api/errors";
import { cageKeys } from "@/lib/queries/cages";
import { hotelKeys } from "@/lib/queries/hotel";
import {
  forgetPendingCostConfirmation,
  rememberPendingCostConfirmation,
} from "@/lib/queries/pending-cost-confirmation";
import { invalidatePets } from "@/lib/queries/pets";
import { spaSlotKeys } from "@/lib/queries/spa-slots";

function isConflictWith(error: unknown, code: string) {
  const apiError = toApiError(error);
  return apiError.status === 409 && apiError.code === code;
}

export function useCreateSpaAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSpaAppointment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: spaSlotKeys.all }),
    onError: (error) => {
      if (isConflictWith(error, "SLOT_FULL")) {
        return queryClient.invalidateQueries({ queryKey: spaSlotKeys.all });
      }
    },
  });
}

export function useCreateHotelAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createHotelAppointment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hotelKeys.availabilityAll }),
    onError: (error) => {
      if (isConflictWith(error, "NO_CAPACITY")) {
        return queryClient.invalidateQueries({ queryKey: hotelKeys.availabilityAll });
      }
    },
  });
}

// Cùng hình dạng khóa với customer-web và manager-web.
export const appointmentKeys = {
  all: ["appointments"] as const,
  list: (params: ListAppointmentsParams) => ["appointments", "list", params] as const,
  detail: (appointmentId: string) => ["appointments", "detail", appointmentId] as const,
  photos: (appointmentId: string) => ["appointments", "detail", appointmentId, "photos"] as const,
  payments: (appointmentId: string) => ["appointments", "detail", appointmentId, "payments"] as const,
};

type PollingOptions = {
  // Mili giây; chỉ chạy khi tab đang hiển thị (mặc định refetchIntervalInBackground = false).
  refetchInterval?: number;
};

export function useAppointments(params: ListAppointmentsParams, options: PollingOptions = {}) {
  return useQuery({
    queryKey: appointmentKeys.list(params),
    queryFn: () => listAppointments(params),
    refetchInterval: options.refetchInterval,
  });
}

// Lịch lưu trú đang ở cửa hàng. Không lọc ngày: `date` của lịch lưu trú khớp mọi lịch có khoảng lưu trú giao với ngày đó.
// Mỗi lịch Đang lưu trú giữ một chuồng nên một trang tối đa 100 lịch (giới hạn pageSize của backend) là đủ, giống số chuồng ở trang chuồng.
export const IN_STAY_LIST_PARAMS: ListAppointmentsParams = { type: "Hotel", status: "InStay", pageSize: 100 };

export function useInStayAppointments() {
  return useAppointments(IN_STAY_LIST_PARAMS);
}

// appointmentId là null, undefined hoặc rỗng thì không tải.
export function useAppointment(appointmentId: string | null | undefined, options: PollingOptions = {}) {
  const isValidId = typeof appointmentId === "string" && appointmentId.trim().length > 0;
  return useQuery({
    queryKey: appointmentKeys.detail(appointmentId ?? ""),
    queryFn: isValidId ? () => getAppointment(appointmentId) : skipToken,
    refetchInterval: options.refetchInterval,
  });
}

// appointmentId là null, undefined hoặc rỗng thì không tải.
export function useAppointmentPhotos(appointmentId: string | null | undefined) {
  const isValidId = typeof appointmentId === "string" && appointmentId.trim().length > 0;
  return useQuery({
    queryKey: appointmentKeys.photos(appointmentId ?? ""),
    queryFn: isValidId ? () => listPhotos(appointmentId) : skipToken,
  });
}

// Làm mới danh sách và chi tiết (gồm ảnh) sau khi đổi trạng thái hoặc tiến độ; trả về Promise để thao tác chỉ xong khi dữ liệu mới đã về.
function refreshAppointments(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
}

// Tiếp nhận hoặc trả thú cưng lưu trú đổi trạng thái lịch và chuồng đang chứa: làm mới lịch (gồm các khoản thanh toán) và chuồng.
function refreshAppointmentsAndCages(queryClient: QueryClient) {
  return Promise.all([refreshAppointments(queryClient), queryClient.invalidateQueries({ queryKey: cageKeys.all })]);
}

// Trả về Promise trong onSettled để nút chỉ hết trạng thái chờ khi dữ liệu mới đã về.
export function useCheckInHotelAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: checkInHotelAppointment,
    onSettled: () => refreshAppointmentsAndCages(queryClient),
  });
}

// Không chờ làm mới trong onSettled: màn chuyển sang trang Chuồng ngay sau khi trả thành công, nên không để chi tiết lịch kịp tải lại và hiện "không còn ở bước trả" trước khi chuyển.
// Khi bị từ chối vì phí trả muộn, lần làm mới này kéo khoản LateFee mới tạo về màn.
export function useCheckOutAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: checkOutAppointment,
    onSettled: () => {
      void refreshAppointmentsAndCages(queryClient);
    },
  });
}

export function useStartAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startAppointment,
    onSettled: () => refreshAppointments(queryClient),
  });
}

export function useMarkServiceDone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markServiceDone,
    onSettled: () => refreshAppointments(queryClient),
  });
}

export function useCompleteAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeAppointment,
    onSettled: () => refreshAppointments(queryClient),
  });
}

export function useUploadPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadPhoto,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: appointmentKeys.photos(variables.appointmentId) });
      void refreshAppointments(queryClient);
    },
    onError: (error, variables) => {
      // Lịch đổi trạng thái hoặc ngoài phạm vi: tải lại chi tiết (gồm ảnh) để màn khớp dữ liệu mới nhất.
      const status = toApiError(error).status;
      if (status === 409 || status === 403 || status === 404) {
        return queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(variables.appointmentId) });
      }
    },
  });
}

// Sau tiếp nhận, đối chiếu cân nặng hay phản hồi chi phí: lịch và hồ sơ thú cưng (cân nặng, nhóm kích cỡ) có thể đã đổi nên làm mới cả hai.
function refreshCheckInData(queryClient: QueryClient) {
  return Promise.all([refreshAppointments(queryClient), invalidatePets(queryClient)]);
}

// Ghi nhớ yêu cầu xác nhận trong onSuccess (chạy trước onSettled) để lần tải lại ngay sau đó đã thấy yêu cầu.
export function useCheckInAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: checkInAppointment,
    onSuccess: (result, variables) => {
      if (result.weightCheck) {
        rememberPendingCostConfirmation(variables.appointmentId, variables.request.actualWeightKg, result.weightCheck);
      }
    },
    onSettled: () => refreshCheckInData(queryClient),
  });
}

export function useWeightCheckAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: weightCheckAppointment,
    onSuccess: (result, variables) => {
      rememberPendingCostConfirmation(variables.appointmentId, variables.request.actualWeightKg, result.weightCheck);
    },
    onSettled: () => refreshCheckInData(queryClient),
  });
}

export function useRespondCostConfirmation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: respondCostConfirmation,
    onSettled: async (_result, error, variables) => {
      const apiError = error === null ? null : toApiError(error);
      // Xóa bộ nhớ tạm trước khi làm mới cache để component không render lại với yêu cầu cũ trong lúc đang refetch.
      if (
        apiError === null ||
        apiError.status === 404 ||
        (apiError.status === 409 && apiError.code === "COST_CONFIRMATION_EXPIRED")
      ) {
        forgetPendingCostConfirmation(variables.appointmentId);
      }
      await refreshCheckInData(queryClient);
    },
  });
}

