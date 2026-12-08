import { readAllPages } from "@/lib/pagination";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listCustomers, unlockBooking, type ListCustomersParams } from "@/lib/api/endpoints/customers";

export const customerKeys = {
  all: ["customers"] as const,
  locked: (params: ListCustomersParams) => ["customers", "locked", params] as const,
};

// MW-09: tải một trang 100 khách bị khóa, không phân trang trên giao diện; gỡ khóa xong danh sách tải lại nên khách còn lại hiện dần.
export const LOCKED_CUSTOMERS_PAGE_SIZE = 100;

export const LOCKED_CUSTOMERS_PARAMS: ListCustomersParams = { page: 1, pageSize: LOCKED_CUSTOMERS_PAGE_SIZE };

export function useLockedCustomers() {
  return useQuery({
    queryKey: customerKeys.locked(LOCKED_CUSTOMERS_PARAMS),
    queryFn: () => readAllPages((page) => listCustomers({ ...LOCKED_CUSTOMERS_PARAMS, page })),
  });
}

// Làm mới danh sách từ server trước khi mutation báo xong, kể cả khi lỗi: 404/409 CUSTOMER_NOT_LOCKED nghĩa là
// khách đã đổi trạng thái (UI-Screens MW-09·D1, Frontend-Conventions 5.1).
export function useUnlockBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customerId: string) => unlockBooking(customerId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: customerKeys.all, refetchType: "all" }),
  });
}
