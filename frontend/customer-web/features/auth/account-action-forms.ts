import { getRateLimitMessage, isRateLimitedError, toApiError } from "@/lib/api/errors";
import type {
  AccountChallengePurpose,
  AccountChallengeSubjectType,
  CompleteAccountActionRequest,
} from "@/lib/api/types";
import { normalizePhone, normalizeVerificationCode } from "@/lib/validation";

export type AccountActionFormValues = {
  phone: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
};

export const ACCOUNT_ACTION_DEFAULT_VALUES: AccountActionFormValues = {
  phone: "",
  code: "",
  newPassword: "",
  confirmPassword: "",
};

export const ACCOUNT_ACTION_UNCERTAIN_MESSAGE =
  "Không xác định được kết quả do mất kết nối. Hãy thử đăng nhập bằng mật khẩu mới trước khi xin mã khác.";
export const CODE_INVALID_OR_EXPIRED_MESSAGE =
  "Thông tin hoặc mã xác minh không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng nhập lại mã hoặc liên hệ quầy.";
export const ACTIVATE_DUPLICATE_CONTACT_MESSAGE =
  "Số điện thoại này bị trùng với một tài khoản khác. Vui lòng dừng thao tác và nhờ quản lý tại quầy kiểm tra hồ sơ.";
export const PASSWORD_REUSED_MESSAGE =
  "Mật khẩu mới không được trùng với mật khẩu hiện tại. Mã xác minh của bạn vẫn chưa bị sử dụng.";

export function toCompleteAccountActionRequest(
  values: AccountActionFormValues,
  subjectType: AccountChallengeSubjectType,
  purpose: AccountChallengePurpose,
): CompleteAccountActionRequest {
  return {
    userName: normalizePhone(values.phone),
    subjectType,
    purpose,
    code: normalizeVerificationCode(values.code),
    // Không trim mật khẩu mới.
    newPassword: values.newPassword,
    confirmPassword: values.confirmPassword,
  };
}

export type AccountActionErrorResult =
  | { kind: "code"; clearCode: true; message: string }
  | { kind: "field"; field: keyof AccountActionFormValues; message: string }
  | { kind: "banner"; message: string };

export function classifyAccountActionError(error: unknown): AccountActionErrorResult {
  const apiError = toApiError(error);

  if (apiError.kind === "network" || (apiError.status !== null && apiError.status >= 500)) {
    return { kind: "banner", message: ACCOUNT_ACTION_UNCERTAIN_MESSAGE };
  }
  if (apiError.code === "CODE_INVALID_OR_EXPIRED") {
    return { kind: "code", clearCode: true, message: CODE_INVALID_OR_EXPIRED_MESSAGE };
  }
  if (apiError.code === "PASSWORD_REUSED") {
    return { kind: "field", field: "newPassword", message: PASSWORD_REUSED_MESSAGE };
  }
  if (apiError.code === "DUPLICATE_CONTACT") {
    return { kind: "banner", message: ACTIVATE_DUPLICATE_CONTACT_MESSAGE };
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
    message: apiError.detail?.trim() || apiError.title?.trim() || "Không thể hoàn tất yêu cầu. Vui lòng thử lại.",
  };
}
