import axios from "axios";
import { apiClient } from "@/lib/api/client";
import { ApiError, toApiError } from "@/lib/api/errors";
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

// POST /auth/complete-account-action: gọi client công khai riêng để tuyệt đối không gửi kèm Bearer cũ.
export async function completeAccountAction(request: CompleteAccountActionRequest): Promise<void> {
  const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (!baseURL) {
    throw new ApiError({
      kind: "configuration",
      detail: "Thiếu NEXT_PUBLIC_API_BASE_URL. Hãy cấu hình URL backend trong .env.local và khởi động lại ứng dụng.",
    });
  }
  try {
    await axios.post(`${baseURL.replace(/\/+$/, "")}/auth/complete-account-action`, request, {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    throw toApiError(error);
  }
}
