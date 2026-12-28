import { getRateLimitMessage, isRateLimitedError, toApiError } from "@/lib/api/errors";
import { STORE_TIME_ZONE } from "@/lib/time";

export type IssueCodeKind = "customer-reset" | "staff-reset" | "customer-activation";

const VIETNAM_DATETIME_FORMAT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: STORE_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function formatCodeExpiryVietnam(expiresAt: string): string {
  const date = new Date(expiresAt);
  if (Number.isNaN(date.valueOf())) return expiresAt;
  return VIETNAM_DATETIME_FORMAT.format(date);
}

export function isCodeExpired(expiresAt: string, nowMs = Date.now()): boolean {
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return nowMs >= expiryMs;
}

export function maskVerificationCode(code: string): string {
  return "•".repeat(code.length || 8);
}

export function getIssueCodeErrorState(error: unknown): {
  message: string;
  shouldRefreshTarget: boolean;
  isUnauthenticated: boolean;
} {
  const apiError = toApiError(error);

  if (apiError.status === 401) {
    return {
      message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại và kiểm tra trạng thái trước khi cấp mã mới.",
      shouldRefreshTarget: false,
      isUnauthenticated: true,
    };
  }
  if (apiError.kind === "network" || (apiError.status !== null && apiError.status >= 500)) {
    return {
      message:
        "Không xác định được phản hồi cấp mã (hệ thống không có chức năng xem lại mã cũ). Hãy xác minh lại và chủ động cấp mã thay thế nếu cần.",
      shouldRefreshTarget: false,
      isUnauthenticated: false,
    };
  }
  if (apiError.code === "ACCOUNT_NOT_LINKED") {
    return {
      message: "Hồ sơ khách hàng chưa có tài khoản đăng nhập. Vui lòng dùng thao tác Kích hoạt tài khoản.",
      shouldRefreshTarget: true,
      isUnauthenticated: false,
    };
  }
  if (apiError.code === "ACCOUNT_DISABLED") {
    return {
      message: "Tài khoản đang bị khóa đăng nhập. Cần xử lý lý do khóa trước, không gộp mở khóa và cấp mã.",
      shouldRefreshTarget: true,
      isUnauthenticated: false,
    };
  }
  if (apiError.code === "ACCOUNT_ALREADY_LINKED") {
    return {
      message: "Hồ sơ này đã được kích hoạt tài khoản đăng nhập. Hãy dùng thao tác Đặt lại mật khẩu nếu cần.",
      shouldRefreshTarget: true,
      isUnauthenticated: false,
    };
  }
  if (apiError.code === "DUPLICATE_CONTACT") {
    return {
      message: "Số điện thoại của hồ sơ này bị trùng với một tài khoản khác. Vui lòng dừng thao tác và kiểm tra lại hồ sơ.",
      shouldRefreshTarget: true,
      isUnauthenticated: false,
    };
  }
  if (apiError.status === 404) {
    return {
      message: "Không tìm thấy hồ sơ đích. Dữ liệu đã được tải lại.",
      shouldRefreshTarget: true,
      isUnauthenticated: false,
    };
  }
  if (isRateLimitedError(apiError)) {
    return {
      message: getRateLimitMessage(apiError),
      shouldRefreshTarget: false,
      isUnauthenticated: false,
    };
  }

  return {
    message: apiError.detail?.trim() || apiError.title?.trim() || "Không thể cấp mã lúc này. Vui lòng thử lại.",
    shouldRefreshTarget: apiError.status === 409,
    isUnauthenticated: false,
  };
}
