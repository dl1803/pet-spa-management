import { getRateLimitMessage, isRateLimitedError, toApiError } from "@/lib/api/errors";
import type { CompleteAccountActionRequest } from "@/lib/api/types";
import { normalizePhone, normalizeVerificationCode } from "@/lib/validation";

export type ResetPasswordFormValues = {
  phone: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
};

export const RESET_PASSWORD_DEFAULT_VALUES: ResetPasswordFormValues = {
  phone: "",
  code: "",
  newPassword: "",
  confirmPassword: "",
};

export const STAFF_RESET_UNCERTAIN_MESSAGE =
  "Không xác định được kết quả do mất kết nối. Hãy thử đăng nhập bằng mật khẩu mới trước khi xin mã khác.";
export const STAFF_CODE_INVALID_OR_EXPIRED_MESSAGE =
  "Thông tin hoặc mã xác minh không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng nhập lại mã hoặc liên hệ quản lý tại quầy.";
export const STAFF_PASSWORD_REUSED_MESSAGE =
  "Mật khẩu mới không được trùng với mật khẩu hiện tại. Mã xác minh của bạn vẫn chưa bị sử dụng.";

export function toStaffResetPasswordRequest(values: ResetPasswordFormValues): CompleteAccountActionRequest {
  return {
    userName: normalizePhone(values.phone),
    subjectType: "Staff",
    purpose: "ResetPassword",
    code: normalizeVerificationCode(values.code),
    newPassword: values.newPassword,
    confirmPassword: values.confirmPassword,
  };
}

export type StaffResetErrorResult =
  | { kind: "code"; message: string }
  | { kind: "field"; field: keyof ResetPasswordFormValues; message: string }
  | { kind: "banner"; message: string };

export function classifyStaffResetError(error: unknown): StaffResetErrorResult {
  const apiError = toApiError(error);

  if (apiError.kind === "network" || (apiError.status !== null && apiError.status >= 500)) {
    return { kind: "banner", message: STAFF_RESET_UNCERTAIN_MESSAGE };
  }
  if (apiError.code === "CODE_INVALID_OR_EXPIRED") {
    return { kind: "code", message: STAFF_CODE_INVALID_OR_EXPIRED_MESSAGE };
  }
  if (apiError.code === "PASSWORD_REUSED") {
    return { kind: "field", field: "newPassword", message: STAFF_PASSWORD_REUSED_MESSAGE };
  }
  if (apiError.code === "VALIDATION_ERROR") {
    return {
      kind: "banner",
      message: apiError.detail?.trim() || "Vui lòng kiểm tra lại thông tin đã nhập.",
    };
  }
  if (isRateLimitedError(apiError)) {
    return { kind: "banner", message: getRateLimitMessage(apiError) };
  }

  return {
    kind: "banner",
    message: apiError.detail?.trim() || apiError.title?.trim() || "Không thể đặt lại mật khẩu. Vui lòng thử lại.",
  };
}
