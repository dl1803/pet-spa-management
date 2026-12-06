import { readAllPages } from "@/lib/pagination";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { createCage, listCages, setCageStatus, updateCage, type ListCagesParams } from "@/lib/api/endpoints/cages";
import type { CageCreateRequest, CagePage, CageUpdateRequest } from "@/lib/api/types";
import { useRefreshAppointments } from "@/lib/queries/appointments";

// MW-07 vùng 4 / MW-04 vùng 8: backend nhận pageSize tối đa 100.
export const CAGE_PAGE_SIZE = 100;

const CAGE_LIST_PARAMS: ListCagesParams = { page: 1, pageSize: CAGE_PAGE_SIZE };

export const cageKeys = {
  all: ["cages"] as const,
  list: (params: ListCagesParams = CAGE_LIST_PARAMS) => ["cages", "list", params] as const,
  completeList: () => ["cages", "complete-list"] as const,
};

export function useCages(options?: {
  enabled?: boolean;
  refetchInterval?: number;
  refetchIntervalInBackground?: boolean;
}) {
  return useQuery({
    queryKey: cageKeys.list(CAGE_LIST_PARAMS),
    queryFn: () => readAllPages((page) => listCages({ ...CAGE_LIST_PARAMS, page })),
    enabled: options?.enabled,
    refetchInterval: options?.refetchInterval,
    refetchIntervalInBackground: options?.refetchIntervalInBackground,
  });
}

// Các phiên bản API cũ chỉ trả cageId trên lịch hẹn.
export function useAppointmentCageCodes(ids: string[]) {
  const first = useCages({ enabled: ids.length > 0 });
  const codes = new Map(first.data?.items.map((cage) => [cage.cageId, cage.code]));
  const remaining = first.data && first.data.items.length < first.data.total && ids.some((id) => !codes.has(id))
    ? Math.max(0, Math.ceil(first.data.total / first.data.pageSize) - 1) : 0;
  const otherPages = useQueries({
    queries: Array.from({ length: remaining }, (_, index) => {
      const params = { page: index + 2, pageSize: CAGE_PAGE_SIZE };
      return { queryKey: cageKeys.list(params), queryFn: () => listCages(params) };
    }),
  });
  for (const page of otherPages) {
    for (const cage of page.data?.items ?? []) codes.set(cage.cageId, cage.code);
  }
  const pages = [first, ...otherPages];
  return {
    codes,
    isPending: ids.length > 0 && pages.some((page) => page.isPending),
    isError: pages.some((page) => page.isError),
    retry: () => Promise.all(pages.filter((page) => page.isError).map((page) => page.refetch())),
  };
}

// Làm mới danh sách chuồng và lịch hẹn liên quan (đề xuất, tổng quan) từ server kể cả khi lỗi 404/409
// để màn hình luôn phản ánh đúng dữ liệu server (Frontend-Architecture 5.1).
function useRefreshCages() {
  const queryClient = useQueryClient();
  const refreshAppointments = useRefreshAppointments();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: cageKeys.all, refetchType: "all" }),
      refreshAppointments(),
    ]);
}

export function useCreateCage() {
  const refreshCages = useRefreshCages();
  return useMutation({
    mutationFn: (request: CageCreateRequest) => createCage(request),
    onSettled: refreshCages,
  });
}

export function useUpdateCage() {
  const refreshCages = useRefreshCages();
  return useMutation({
    mutationFn: (params: { cageId: string; request: CageUpdateRequest }) => updateCage(params.cageId, params.request),
    onSettled: refreshCages,
  });
}

export function useSetCageStatus() {
  const refreshCages = useRefreshCages();
  return useMutation({
    mutationFn: (params: { cageId: string; isActive: boolean }) => setCageStatus(params.cageId, params.isActive),
    onSettled: refreshCages,
  });
}
