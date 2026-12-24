import { apiClient } from "@/lib/api/client";
import type { ChangePasswordRequest, CompleteAccountActionRequest, Me } from "@/lib/api/types";

// GET /me: tài khoản lấy từ access token, không gửi id.
export async function getMe() {
  const { data } = await apiClient.get<Me>("/me");
  return data;
}

export async function updateMe(fullName: string) {
  await apiClient.put("/me", { fullName });
}

// POST /auth/change-password: apiClient đã bỏ qua refresh với URL bắt đầu bằng /auth/.
export async function changePassword(request: ChangePasswordRequest): Promise<void> {
  await apiClient.post("/auth/change-password", request);
}

// POST /auth/complete-account-action: dùng apiClient chung nhưng tắt header Authorization để không gửi kèm Bearer cũ.
export async function completeAccountAction(request: CompleteAccountActionRequest): Promise<void> {
  await apiClient.post("/auth/complete-account-action", request, { skipAuthHeader: true });
}
