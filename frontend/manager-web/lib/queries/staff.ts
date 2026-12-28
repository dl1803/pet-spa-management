import { readAllPages } from "@/lib/pagination";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  activateStaff,
  createStaff,
  deactivateStaff,
  issueStaffResetCode,
  listStaff,
  updateStaff,
  type ListStaffParams,
} from "@/lib/api/endpoints/staff";
import type { StaffCreateRequest, StaffUpdateRequest } from "@/lib/api/types";
import { useRefreshAppointments } from "@/lib/queries/appointments";

export const staffKeys = {
  all: ["staff"] as const,
  list: (params: ListStaffParams) => ["staff", "list", params] as const,
};

// MW-08 vùng 3: tải một trang 100 nhân viên, không phân trang trên giao diện (UI-Screens).
export const STAFF_PAGE_SIZE = 100;

const STAFF_PARAMS: ListStaffParams = { page: 1, pageSize: STAFF_PAGE_SIZE };

export function useStaffList(options?: { enabled?: boolean; refetchInterval?: number; refetchIntervalInBackground?: boolean }) {
  return useQuery({
    queryKey: staffKeys.list(STAFF_PARAMS),
    queryFn: () => readAllPages((page) => listStaff({ ...STAFF_PARAMS, page })),
    ...options,
  });
}

// Làm mới danh sách từ server trước khi mutation báo xong, kể cả khi lỗi (404/409 nghĩa là dữ liệu đã đổi),
// để màn hình luôn hiển thị kết quả server (Frontend-Architecture 5.1).
function useRefreshStaff() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: staffKeys.all, refetchType: "all" });
}

function useRefreshWorkShifts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["work-shifts"] });
}

export function useCreateStaff() {
  const refreshStaff = useRefreshStaff();
  return useMutation({
    mutationFn: (request: StaffCreateRequest) => createStaff(request),
    onSettled: refreshStaff,
  });
}

export function useUpdateStaff() {
  const refreshStaff = useRefreshStaff();
  return useMutation({
    mutationFn: (params: { staffId: string; request: StaffUpdateRequest }) => updateStaff(params.staffId, params.request),
    onSettled: refreshStaff,
  });
}

// Vô hiệu hóa nhân viên spa đưa lịch Đã xác nhận của họ về Chờ xác nhận (BR-27): làm mới cả danh sách lịch hẹn,
// gợi ý phân công, ca làm và tổng quan để màn hình hiện đúng kết quả server.
export function useDeactivateStaff() {
  const refreshStaff = useRefreshStaff();
  const refreshAppointments = useRefreshAppointments();
  const refreshWorkShifts = useRefreshWorkShifts();
  return useMutation({
    mutationFn: (staffId: string) => deactivateStaff(staffId),
    retry: false,
    onSettled: () => Promise.all([refreshStaff(), refreshAppointments(), refreshWorkShifts()]),
  });
}

export function useActivateStaff() {
  const refreshStaff = useRefreshStaff();
  const refreshAppointments = useRefreshAppointments();
  const refreshWorkShifts = useRefreshWorkShifts();
  return useMutation({
    mutationFn: (staffId: string) => activateStaff(staffId),
    retry: false,
    onSettled: () => Promise.all([refreshStaff(), refreshAppointments(), refreshWorkShifts()]),
  });
}

export function useIssueStaffResetCode() {
  return useMutation({
    mutationFn: (staffId: string) => issueStaffResetCode(staffId),
    retry: false,
    gcTime: 0,
  });
}
