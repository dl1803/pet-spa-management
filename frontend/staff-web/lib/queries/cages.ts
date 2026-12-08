import { skipToken, useQuery } from "@tanstack/react-query";
import { collectPages } from "@/lib/api/pagination";
import { CAGE_PAGE_SIZE, getAssignedCage, listCages, type ListCagesParams } from "@/lib/api/endpoints/cages";

export { CAGE_PAGE_SIZE };

const CAGE_LIST_PARAMS: ListCagesParams = { page: 1, pageSize: CAGE_PAGE_SIZE };

// Cùng hình dạng khóa với manager-web.
export const cageKeys = {
  all: ["cages"] as const,
  list: (params: ListCagesParams = CAGE_LIST_PARAMS) => ["cages", "list", params] as const,
  assigned: (id: string | null) => ["cages", "assigned", id] as const,
};

export function useAssignedCage(id: string | null) {
  return useQuery({
    queryKey: cageKeys.assigned(id),
    queryFn: id ? () => getAssignedCage(id) : skipToken,
  });
}

// enabled = false thì không tải (màn chỉ cần chuồng khi lịch có cageId).
export function useCages(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...cageKeys.all, "all-pages"],
    queryFn: () => collectPages((page) => listCages({ page, pageSize: CAGE_PAGE_SIZE }), (cage) => cage.cageId),
    enabled: options?.enabled,
  });
}

export function useCageCodes(cageIds: readonly (string | null | undefined)[]) {
  const cages = useCages({ enabled: cageIds.some(Boolean) }).data;
  return new Map(cages?.map(({ cageId, code }) => [cageId, code]));
}
