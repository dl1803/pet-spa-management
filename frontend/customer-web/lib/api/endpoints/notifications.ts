import { apiClient } from "@/lib/api/client";
import type { NotificationPage } from "@/lib/api/types";

export type ListNotificationsParams = {
  page: number;
  pageSize: number;
};

// GET /notifications: thông báo gửi cho người đang đăng nhập, mới nhất trước, kèm `unread` (tổng số chưa đọc của cả danh sách).
// page từ 1, pageSize từ 1 đến 100; ngoài khoảng trả 400 VALIDATION_ERROR.
export async function listNotifications({ page, pageSize }: ListNotificationsParams, signal?: AbortSignal) {
  const { data } = await apiClient.get<NotificationPage>("/notifications", { params: { page, pageSize }, signal });
  return data;
}

// POST /notifications/{id}/read: đánh dấu thông báo của chính mình đã đọc (204 không nội dung; đã đọc rồi vẫn 204).
// Lỗi: 403 FORBIDDEN (thông báo của người khác), 404 NOT_FOUND.
export async function markNotificationRead(notificationId: string): Promise<void> {
  await apiClient.post(`/notifications/${encodeURIComponent(notificationId)}/read`);
}
