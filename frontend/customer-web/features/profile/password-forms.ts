import { getRateLimitMessage, isRateLimitedError, toApiError } from "@/lib/api/errors";
import type { ChangePasswordRequest } from "@/lib/api/types";

export type ChangePasswordFormValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export const CHANGE_PASSWORD_DEFAULT_VALUES: ChangePasswordFormValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export const CHANGE_PASSWORD_SUCCESS_MESSAGE = "Đã đổi mật khẩu. Vui lòng đăng nhập lại.";
export const CHANGE_PASSWORD_UNCERTAIN_MESSAGE =
  "Không xác định được kết quả do mất kết nối. Vui lòng không gửi lại liên tiếp; hãy thử đăng nhập bằng mật khẩu mới hoặc mật khẩu cũ.";
export const CHANGE_PASSWORD_CLEAR_FAILED_MESSAGE =
  "Mật khẩu đã được đổi, nhưng chưa xóa được phiên cục bộ trên trình duyệt. Hãy bấm “Thử xóa phiên lại” để quay về đăng nhập.";
export const CURRENT_PASSWORD_INVALID_MESSAGE = "Mật khẩu hiện tại không đúng.";
export const PASSWORD_REUSED_MESSAGE = "Mật khẩu mới không được trùng với mật khẩu hiện tại.";
export const SESSION_EXPIRED_DURING_CHANGE_MESSAGE = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";

export function toChangePasswordRequest(values: ChangePasswordFormValues): ChangePasswordRequest {
  // Không trim mật khẩu để giữ nguyên chuỗi người dùng nhập.
  return {
    currentPassword: values.currentPassword,
    newPassword: values.newPassword,
    confirmPassword: values.confirmPassword,
  };
}

export type ChangePasswordErrorAction =
  | { kind: "field"; field: keyof ChangePasswordFormValues; message: string }
  | { kind: "expired"; message: string }
  | { kind: "uncertain"; message: string }
  | { kind: "banner"; message: string };

export function classifyChangePasswordError(error: unknown): ChangePasswordErrorAction {
  const apiError = toApiError(error);

  if (apiError.kind === "network" || (apiError.status !== null && apiError.status >= 500)) {
    return { kind: "uncertain", message: CHANGE_PASSWORD_UNCERTAIN_MESSAGE };
  }
  if (apiError.status === 401) {
    return { kind: "expired", message: SESSION_EXPIRED_DURING_CHANGE_MESSAGE };
  }
  if (apiError.code === "CURRENT_PASSWORD_INVALID") {
    return { kind: "field", field: "currentPassword", message: CURRENT_PASSWORD_INVALID_MESSAGE };
  }
  if (apiError.code === "PASSWORD_REUSED") {
    return { kind: "field", field: "newPassword", message: PASSWORD_REUSED_MESSAGE };
  }
  if (apiError.code === "VALIDATION_ERROR") {
    return {
      kind: "field",
      field: "newPassword",
      message: apiError.detail?.trim() || "Mật khẩu mới chưa đáp ứng yêu cầu.",
    };
  }
  if (isRateLimitedError(apiError)) {
    return { kind: "banner", message: getRateLimitMessage(apiError) };
  }

  return {
    kind: "banner",
    message: apiError.detail?.trim() || apiError.title?.trim() || "Không thể đổi mật khẩu. Vui lòng thử lại.",
  };
}
