import { apiClient } from "@/lib/api/client";
import type { CustomerPage } from "@/lib/api/types";

// Chỉ khai báo tham số màn đang dùng (openapi Page, PageSize).
export type ListCustomersParams = {
  page?: number;
  pageSize?: number;
};

// GET /customers (listCustomers): với Quản lý backend chỉ trả khách đang bị khóa tự đặt lịch (FR-BOOK-07); không gửi `search` (dành cho Lễ tân).
export async function listCustomers(params: ListCustomersParams) {
  const { data } = await apiClient.get<CustomerPage>("/customers", { params });
  return data;
}

// POST /customers/{id}/unlock-booking (unlockBooking): chỉ Quản lý, không có body; 204.
// 404 NOT_FOUND khi không có khách; 409 CUSTOMER_NOT_LOCKED khi khách không còn bị khóa (BR-15).
export async function unlockBooking(customerId: string): Promise<void> {
  await apiClient.post(`/customers/${encodeURIComponent(customerId)}/unlock-booking`);
}
