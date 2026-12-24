import { isAxiosError } from "axios";

export const BACKEND_ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "BOOKING_LOCKED",
  "NOT_FOUND",
  "DUPLICATE_CONTACT",
  "SLOT_FULL",
  "NO_CAPACITY",
  "STAFF_CONFLICT",
  "CAGE_CONFLICT",
  "HOTEL_PRICING_NOT_CONFIGURED",
  "INVALID_TRANSITION",
  "CHANGE_WINDOW_CLOSED",
  "PHOTO_REQUIRED",
  "SERVICES_INCOMPLETE",
  "STAFF_COUNT_MISMATCH",
  "SHIFT_OVERLAP",
  "SHIFT_HAS_APPOINTMENTS",
  "COST_CONFIRMATION_PENDING",
  "PAYMENT_NOT_DUE",
  "AMOUNT_MISMATCH",
  "STAFF_OUT_OF_SHIFT",
  "CUSTOMER_NOT_LOCKED",
  "DUPLICATE_CAGE_CODE",
  "COST_CONFIRMATION_EXPIRED",
  "CURRENT_PASSWORD_INVALID",
  "PASSWORD_REUSED",
  "CODE_INVALID_OR_EXPIRED",
  "ACCOUNT_NOT_LINKED",
  "ACCOUNT_DISABLED",
  "ACCOUNT_ALREADY_LINKED",
  "RATE_LIMITED",
] as const;

export { BACKEND_ERROR_CODES as ERROR_CODES };
export type ErrorCode = (typeof BACKEND_ERROR_CODES)[number];

export type ErrorEnvelope = {
  status: number;
  code?: string;
  title: string;
  detail?: string;
};

export function isErrorEnvelope(data: unknown): data is ErrorEnvelope {
  if (typeof data !== "object" || data === null) return false;
  const value = data as Record<string, unknown>;
  return (
    typeof value.status === "number" && Number.isInteger(value.status) && value.status >= 400 && value.status <= 599 &&
    typeof value.title === "string" &&
    (value.code === undefined || typeof value.code === "string") &&
    (value.detail === undefined || typeof value.detail === "string")
  );
}

export type ApiErrorKind = "http" | "network" | "configuration" | "local" | "unknown";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly code: string | null;
  readonly title: string | null;
  readonly detail: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(init: {
    kind: ApiErrorKind;
    status?: number | null;
    code?: string | null;
    title?: string | null;
    detail?: string | null;
    retryAfterSeconds?: number | null;
    cause?: unknown;
  }) {
    super(init.detail ?? init.title ?? `ApiError (${init.kind})`, { cause: init.cause });
    this.name = "ApiError";
    this.kind = init.kind;
    this.status = init.status ?? null;
    this.code = init.code ?? null;
    this.title = init.title ?? null;
    this.detail = init.detail ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }
}

export function parseRetryAfterSeconds(headers: unknown): number | null {
  if (typeof headers !== "object" || headers === null) return null;
  const record = headers as Record<string, unknown>;
  const raw = record["retry-after"] ?? record["Retry-After"];
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const trimmed = String(raw).trim();
  if (!/^[0-9]+$/.test(trimmed)) return null;
  const seconds = Number(trimmed);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (isAxiosError(error)) {
    if (!error.response) return new ApiError({ kind: "network", cause: error });

    const { status, data, headers } = error.response;
    const retryAfterSeconds = parseRetryAfterSeconds(headers);
    if (isErrorEnvelope(data)) {
      return new ApiError({
        kind: "http",
        status,
        code: data.code,
        title: data.title,
        detail: data.detail,
        retryAfterSeconds,
        cause: error,
      });
    }
    return new ApiError({ kind: "http", status, retryAfterSeconds, cause: error });
  }

  return new ApiError({ kind: "unknown", cause: error });
}

export const ERROR_MESSAGES = {
  network: "Không kết nối được máy chủ, vui lòng thử lại.",
  server: "Có lỗi xảy ra, vui lòng thử lại sau.",
  rateLimited: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.",
  forbiddenTitle: "Bạn không có quyền xem trang này",
  forbiddenDetail: "Lỗi 403. Trang nằm ngoài phạm vi vai trò của bạn.",
} as const;

export function getRateLimitMessage(error: unknown): string {
  const retryAfter = toApiError(error).retryAfterSeconds;
  if (retryAfter !== null) {
    return `Bạn đã thử quá nhiều lần. Vui lòng thử lại sau ${retryAfter} giây.`;
  }
  return ERROR_MESSAGES.rateLimited;
}

export const PENDING_APPOINTMENT_CHANGED_MESSAGE = "Lịch hẹn đã thay đổi. Kiểm tra thông tin và đề xuất mới trước khi tiếp tục.";

// The preflight GET succeeded, but the item changed since the manager reviewed it.
export class PendingAppointmentChanged extends ApiError {
  constructor() {
    super({ kind: "local", detail: PENDING_APPOINTMENT_CHANGED_MESSAGE });
  }
}

export function isForbiddenError(error: unknown) {
  const apiError = toApiError(error);
  return apiError.status === 403 && (apiError.code === null || apiError.code === "FORBIDDEN");
}

export function isRateLimitedError(error: unknown) {
  return toApiError(error).status === 429;
}

export function getErrorMessage(error: unknown): string {
  const apiError = toApiError(error);

  if (apiError.kind === "configuration") {
    return process.env.NODE_ENV === "development" ? apiError.message : ERROR_MESSAGES.server;
  }
  if (apiError instanceof PendingAppointmentChanged) return PENDING_APPOINTMENT_CHANGED_MESSAGE;
  if (apiError.kind === "network") return ERROR_MESSAGES.network;
  if (apiError.kind === "unknown" || apiError.status === null || apiError.status >= 500) {
    return ERROR_MESSAGES.server;
  }
  if (isRateLimitedError(apiError)) return getRateLimitMessage(apiError);
  if (isForbiddenError(apiError)) return ERROR_MESSAGES.forbiddenTitle;

  return apiError.detail?.trim() || apiError.title?.trim() || ERROR_MESSAGES.server;
}
