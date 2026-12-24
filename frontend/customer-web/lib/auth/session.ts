import { isAxiosError } from "axios";
import { clearLocalSession, logoutSession, refreshSession } from "@/lib/api/endpoints/auth";
import { apiClient, setAccessTokenProvider } from "@/lib/api/client";
import { toApiError } from "@/lib/api/errors";
import { ROUTES, SESSION_EXPIRED_PARAM, SESSION_EXPIRED_VALUE, withQuery } from "@/lib/routes";

declare module "axios" {
  interface AxiosRequestConfig {
    // true: không làm mới phiên khi gặp 401 (lời gọi /api/session/*, lời gọi ẩn danh, lần gửi lại sau khi làm mới).
    skipAuthRefresh?: boolean;
  }
}

const SESSION_CHANNEL_NAME = "ps_customer_session";
const SESSION_EVENT_STORAGE_KEY = "ps_customer_session_event";

export type SessionBroadcastEvent = "logout" | "password-changed";

// Access token chỉ nằm trong bộ nhớ, mất khi tải lại trang.
let accessToken: string | null = null;
let isExpiring = false;
let isClearing = false;
let sessionEpoch = 0;

setAccessTokenProvider(() => accessToken);

export function setAccessToken(token: string) {
  sessionEpoch += 1;
  accessToken = token;
  isExpiring = false;
  isClearing = false;
}

export function clearAccessToken() {
  sessionEpoch += 1;
  accessToken = null;
}

export function beginClearingSession() {
  isClearing = true;
  clearAccessToken();
}

export function hasAccessToken() {
  return accessToken !== null;
}

export function broadcastSessionEvent(event: SessionBroadcastEvent) {
  if (typeof window === "undefined") return;
  try {
    if (typeof BroadcastChannel === "function") {
      const channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
      channel.postMessage(event);
      channel.close();
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn BroadcastChannel.
  }
  try {
    window.localStorage.setItem(SESSION_EVENT_STORAGE_KEY, `${event}:${Date.now()}`);
    window.localStorage.removeItem(SESSION_EVENT_STORAGE_KEY);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage.
  }
}

export function subscribeSessionEvents(onEvent: (event: SessionBroadcastEvent) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const parse = (raw: unknown): SessionBroadcastEvent | null => {
    if (raw === "logout" || raw === "password-changed") return raw;
    if (typeof raw === "string") {
      const prefix = raw.split(":")[0];
      if (prefix === "logout" || prefix === "password-changed") return prefix;
    }
    return null;
  };

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel === "function") {
      channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
      channel.onmessage = (message) => {
        const event = parse(message.data);
        if (event) onEvent(event);
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (storageEvent: StorageEvent) => {
    if (storageEvent.key !== SESSION_EVENT_STORAGE_KEY || !storageEvent.newValue) return;
    const event = parse(storageEvent.newValue);
    if (event) onEvent(event);
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    channel?.close();
    window.removeEventListener("storage", handleStorage);
  };
}

async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && typeof navigator.locks?.request === "function") {
    return navigator.locks.request("ps_customer_session_refresh", task);
  }
  return task();
}

let refreshing: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  if (isClearing) {
    return Promise.reject(new Error("Phiên đăng nhập đang được xóa."));
  }
  const startEpoch = sessionEpoch;
  refreshing ??= withRefreshLock(() =>
    refreshSession().then(({ accessToken: token }) => {
      // Bỏ qua kết quả refresh về muộn sau khi đã bắt đầu xóa phiên / đăng xuất.
      if (isClearing || sessionEpoch !== startEpoch) {
        throw new Error("Phiên đăng nhập đã thay đổi.");
      }
      setAccessToken(token);
      return token;
    }),
  ).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// Hết phiên: xóa cookie ở máy chủ rồi tải hẳn trang đăng nhập. Tải cứng xóa luôn access token và bộ đệm TanStack Query.
export async function expireSession() {
  if (isExpiring || isClearing) return;
  isExpiring = true;
  clearAccessToken();
  try {
    await logoutSession();
  } catch {
    // Lỗi mạng: vẫn chuyển về đăng nhập.
  }
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.replace(withQuery(ROUTES.login, { next, [SESSION_EXPIRED_PARAM]: SESSION_EXPIRED_VALUE }));
}

export async function clearSessionOnly() {
  beginClearingSession();
  broadcastSessionEvent("password-changed");
  await clearLocalSession();
}

// Interceptor chạy sau interceptor chuẩn hóa lỗi của client.ts nên nhận ApiError; cấu hình gốc nằm ở `cause`.
apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  const apiError = toApiError(error);
  const config = isAxiosError(apiError.cause) ? apiError.cause.config : undefined;
  if (apiError.status !== 401 || config === undefined || config.skipAuthRefresh || isClearing) throw apiError;

  try {
    await refreshAccessToken();
  } catch (refreshError) {
    const refreshApiError = toApiError(refreshError);
    if (refreshApiError.status === 401) void expireSession();
    throw refreshApiError;
  }
  // Gửi lại đúng một lần với token mới (Bearer được interceptor yêu cầu gắn lại).
  return apiClient({ ...config, skipAuthRefresh: true });
});

