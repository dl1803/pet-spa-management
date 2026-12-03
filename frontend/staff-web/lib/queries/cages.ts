import { skipToken, useQueries, useQuery } from "@tanstack/react-query";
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
    queryKey: cageKeys.list(CAGE_LIST_PARAMS),
    queryFn: () => listCages(CAGE_LIST_PARAMS),
    enabled: options?.enabled,
  });
}

export function useCageCodes(cageIds: readonly (string | null | undefined)[]) {
  const firstPage = useCages({ enabled: cageIds.some(Boolean) }).data;
  const codes = new Map(firstPage?.items.map(({ cageId, code }) => [cageId, code]));
  const needsMore = firstPage && cageIds.some((id) => id && !codes.has(id));
  const remaining = needsMore ? Math.ceil(firstPage.total / firstPage.pageSize) - 1 : 0;
  const pages = useQueries({
    queries: Array.from({ length: remaining }, (_, index) => {
      const params = { page: index + 2, pageSize: CAGE_PAGE_SIZE };
      return { queryKey: cageKeys.list(params), queryFn: () => listCages(params) };
    }),
  });
  for (const page of pages) {
    for (const { cageId, code } of page.data?.items ?? []) codes.set(cageId, code);
  }
  return codes;
}
