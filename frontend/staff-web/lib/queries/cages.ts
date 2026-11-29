import { useQuery } from "@tanstack/react-query";
import { listCages, type ListCagesParams } from "@/lib/api/endpoints/cages";

// Backend nhận pageSize tối đa 100; cửa hàng có ít chuồng nên lấy một trang, không phân trang trên giao diện.
export const CAGE_PAGE_SIZE = 100;

const CAGE_LIST_PARAMS: ListCagesParams = { page: 1, pageSize: CAGE_PAGE_SIZE };

// Cùng hình dạng khóa với manager-web.
export const cageKeys = {
  all: ["cages"] as const,
  list: (params: ListCagesParams = CAGE_LIST_PARAMS) => ["cages", "list", params] as const,
};

// enabled = false thì không tải (màn chỉ cần chuồng khi lịch có cageId).
export function useCages(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: cageKeys.list(CAGE_LIST_PARAMS),
    queryFn: () => listCages(CAGE_LIST_PARAMS),
    enabled: options?.enabled,
  });
}
