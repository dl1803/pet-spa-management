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
