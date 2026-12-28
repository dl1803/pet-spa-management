import { apiClient } from "@/lib/api/client";
import type {
  CustomerAccountStatus,
  CustomerDetail,
  CustomerDirectoryPage,
  CustomerPage,
  IssueCodeRequest,
  IssueCodeResponse,
} from "@/lib/api/types";

// Chỉ khai báo tham số màn đang dùng (openapi Page, PageSize).
export type ListCustomersParams = {
  page?: number;
  pageSize?: number;
};

export type CustomerDirectoryParams = {
  search?: string;
  accountStatus?: CustomerAccountStatus;
  isBookingLocked?: boolean;
  page?: number;
  pageSize?: number;
};

// GET /customers (listCustomers): với Quản lý backend chỉ trả khách đang bị khóa tự đặt lịch (FR-BOOK-07); không gửi `search` (dành cho Lễ tân).
export async function listCustomers(params: ListCustomersParams) {
  const { data } = await apiClient.get<CustomerPage>("/customers", { params });
  return data;
}

// GET /customers/directory: chỉ Quản lý, lọc AND theo search/accountStatus/isBookingLocked.
export async function listCustomerDirectory(params: CustomerDirectoryParams, signal?: AbortSignal) {
  const query: Record<string, string | number | boolean> = {};
  const trimmedSearch = params.search?.trim();
  if (trimmedSearch) query.search = trimmedSearch.slice(0, 150);
  if (params.accountStatus) query.accountStatus = params.accountStatus;
  if (typeof params.isBookingLocked === "boolean") query.isBookingLocked = params.isBookingLocked;
  if (params.page !== undefined) query.page = params.page;
  if (params.pageSize !== undefined) query.pageSize = params.pageSize;

  const { data } = await apiClient.get<CustomerDirectoryPage>("/customers/directory", { params: query, signal });
  return data;
}

// GET /customers/{id}: chi tiết một hồ sơ khách hàng cho Quản lý.
export async function getCustomerDetail(customerId: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<CustomerDetail>(`/customers/${encodeURIComponent(customerId)}`, { signal });
  return data;
}

// POST /customers/{id}/unlock-booking (unlockBooking): chỉ Quản lý, không có body; 204.
// 404 NOT_FOUND khi không có khách; 409 CUSTOMER_NOT_LOCKED khi khách không còn bị khóa (BR-15).
export async function unlockBooking(customerId: string): Promise<void> {
  await apiClient.post(`/customers/${encodeURIComponent(customerId)}/unlock-booking`, undefined, {
    skipSessionRetry: true,
  });
}

// POST /customers/{id}/deactivate: vô hiệu hóa đăng nhập khách hàng, không đổi cờ khóa đặt lịch.
export async function deactivateCustomer(customerId: string): Promise<void> {
  await apiClient.post(`/customers/${encodeURIComponent(customerId)}/deactivate`, undefined, {
    skipSessionRetry: true,
  });
}

// POST /customers/{id}/activate: mở lại đăng nhập cho tài khoản khách đã liên kết, không đổi cờ khóa đặt lịch.
export async function activateCustomer(customerId: string): Promise<void> {
  await apiClient.post(`/customers/${encodeURIComponent(customerId)}/activate`, undefined, {
    skipSessionRetry: true,
  });
}

// POST /customers/{id}/password-reset-code: cấp mã đặt lại mật khẩu 8 chữ số dùng một lần (15 phút).
export async function issueCustomerResetCode(customerId: string) {
  const body: IssueCodeRequest = { identityVerified: true };
  const { data } = await apiClient.post<IssueCodeResponse>(
    `/customers/${encodeURIComponent(customerId)}/password-reset-code`,
    body,
    { skipSessionRetry: true },
  );
  return data;
}

// POST /customers/{id}/activation-code: cấp mã kích hoạt cho hồ sơ vãng lai (15 phút).
export async function issueCustomerActivationCode(customerId: string) {
  const body: IssueCodeRequest = { identityVerified: true };
  const { data } = await apiClient.post<IssueCodeResponse>(
    `/customers/${encodeURIComponent(customerId)}/activation-code`,
    body,
    { skipSessionRetry: true },
  );
  return data;
}
