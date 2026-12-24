import { readAllPages } from "@/lib/pagination";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  activateCustomer,
  deactivateCustomer,
  getCustomerDetail,
  issueCustomerActivationCode,
  issueCustomerResetCode,
  listCustomerDirectory,
  listCustomers,
  unlockBooking,
  type CustomerDirectoryParams,
  type ListCustomersParams,
} from "@/lib/api/endpoints/customers";

export const customerKeys = {
  all: ["customers"] as const,
  locked: (params: ListCustomersParams) => ["customers", "locked", params] as const,
  directory: (params: CustomerDirectoryParams) => ["customers", "directory", params] as const,
  detail: (customerId: string) => ["customers", "detail", customerId] as const,
};

// MW-09: tải một trang 100 khách bị khóa, không phân trang trên giao diện; gỡ khóa xong danh sách tải lại nên khách còn lại hiện dần.
export const LOCKED_CUSTOMERS_PAGE_SIZE = 100;
export const CUSTOMER_DIRECTORY_PAGE_SIZE = 20;

export const LOCKED_CUSTOMERS_PARAMS: ListCustomersParams = { page: 1, pageSize: LOCKED_CUSTOMERS_PAGE_SIZE };

export function useLockedCustomers() {
  return useQuery({
    queryKey: customerKeys.locked(LOCKED_CUSTOMERS_PARAMS),
    queryFn: () => readAllPages((page) => listCustomers({ ...LOCKED_CUSTOMERS_PARAMS, page })),
  });
}

export function useCustomerDirectory(params: CustomerDirectoryParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: customerKeys.directory(params),
    queryFn: ({ signal }) => listCustomerDirectory(params, signal),
    enabled: options?.enabled,
  });
}

// Không giữ placeholderData khi đổi ID để tránh hiển thị nhầm thông tin khách trước đó.
export function useCustomerDetail(customerId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: customerKeys.detail(customerId),
    queryFn: ({ signal }) => getCustomerDetail(customerId, signal),
    enabled: options?.enabled ?? Boolean(customerId),
  });
}

function useRefreshCustomers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: customerKeys.all, refetchType: "all" });
}

// Làm mới danh sách từ server trước khi mutation báo xong, kể cả khi lỗi: 404/409 CUSTOMER_NOT_LOCKED nghĩa là
// khách đã đổi trạng thái (UI-Screens MW-09·D1, Frontend-Conventions 5.1).
export function useUnlockBooking() {
  const refreshCustomers = useRefreshCustomers();
  return useMutation({
    mutationFn: (customerId: string) => unlockBooking(customerId),
    retry: false,
    onSettled: refreshCustomers,
  });
}

export function useDeactivateCustomer() {
  const refreshCustomers = useRefreshCustomers();
  return useMutation({
    mutationFn: (customerId: string) => deactivateCustomer(customerId),
    retry: false,
    onSettled: refreshCustomers,
  });
}

export function useActivateCustomer() {
  const refreshCustomers = useRefreshCustomers();
  return useMutation({
    mutationFn: (customerId: string) => activateCustomer(customerId),
    retry: false,
    onSettled: refreshCustomers,
  });
}

// Cấp mã một lần: gcTime = 0, retry = false để tuyệt đối không lưu mã trong cache mutation.
export function useIssueCustomerResetCode() {
  return useMutation({
    mutationFn: (customerId: string) => issueCustomerResetCode(customerId),
    retry: false,
    gcTime: 0,
  });
}

export function useIssueCustomerActivationCode() {
  return useMutation({
    mutationFn: (customerId: string) => issueCustomerActivationCode(customerId),
    retry: false,
    gcTime: 0,
  });
}
