import { apiClient } from "@/lib/api/client";
import type { CagePage } from "@/lib/api/types";

export type ListCagesParams = {
  page?: number;
  pageSize?: number;
};

// GET /cages (listCages): Lễ tân và Quản lý xem danh sách chuồng kèm tình trạng trống / đang chứa (BR-21).
export async function listCages(params: ListCagesParams = {}) {
  const { data } = await apiClient.get<CagePage>("/cages", { params });
  return data;
}

export const CAGE_PAGE_SIZE = 100;

export async function getAssignedCage(cageId: string) {
  for (let page = 1; ; page++) {
    const result = await listCages({ page, pageSize: CAGE_PAGE_SIZE });
    const cage = result.items.find((item) => item.cageId === cageId);
    if (cage) return cage;
    if (!result.items.length || page * result.pageSize >= result.total) return null;
  }
}
