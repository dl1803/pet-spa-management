"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { getMe, updateMe } from "@/lib/api/endpoints/accounts";
import { setAccessTokenProvider, setSessionHandlers } from "@/lib/api/client";
import { ApiError, toApiError } from "@/lib/api/errors";
import type { LoginRequest, Me, StaffRole } from "@/lib/api/types";
import { SERVING_CUSTOMER_STORAGE_KEY } from "@/lib/serving-customer";
import { LOGIN_REASON_PASSWORD_CHANGED } from "./constants";
import { buildLoginPath, type LoginPathReason } from "./paths";
import { isStaffMe } from "./roles";
import { refreshAccessToken, requestClearSession, requestLogin, requestLogout } from "./session-client";

const SESSION_CHANNEL_NAME = "ps_staff_session";
const SESSION_EVENT_STORAGE_KEY = "ps_staff_session_event";

export type StaffSessionBroadcastEvent = "logout" | "password-changed";

// Access token chỉ nằm trong biến của module này (bộ nhớ trình duyệt), mất khi tải lại trang.
let accessToken: string | null = null;
let isClearingSession = false;
let sessionEpoch = 0;

function storeAccessToken(token: string | null) {
  sessionEpoch += 1;
  accessToken = token;
  if (token !== null) isClearingSession = false;
  setAccessTokenProvider(() => accessToken);
}

export function broadcastStaffSessionEvent(event: StaffSessionBroadcastEvent) {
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

export function subscribeStaffSessionEvents(onEvent: (event: StaffSessionBroadcastEvent) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const parse = (raw: unknown): StaffSessionBroadcastEvent | null => {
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

export type SessionStatus = "idle" | "restoring" | "authenticated" | "failed";

type SessionContextValue = {
  status: SessionStatus;
  me: Me | null;
  // Vai trò trong web nhân viên; null khi chưa có phiên.
  staffRole: StaffRole | null;
  // Lỗi tạm khi khôi phục phiên (mất mạng, 429, 5xx); phiên bị từ chối thì đã chuyển về màn đăng nhập.
  error: ApiError | null;
  signIn: (request: LoginRequest) => Promise<Me>;
  restore: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAfterPasswordChange: () => Promise<void>;
  forceLeaveExpired: () => void;
  saveFullName: (fullName: string) => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

// Xóa mọi dấu vết phiên rồi tải lại trang đăng nhập: bộ nhớ (token, bộ đệm Query, khách đang phục vụ) sạch hoàn toàn.
function leaveSession(options: { expired: boolean; reason?: LoginPathReason }) {
  storeAccessToken(null);
  try {
    window.sessionStorage.removeItem(SERVING_CUSTOMER_STORAGE_KEY);
  } catch {
    // Trình duyệt chặn sessionStorage: không có gì để xóa.
  }
  const next = options.expired && !options.reason ? window.location.pathname + window.location.search : null;
  window.location.replace(buildLoginPath({ next, expired: options.expired, reason: options.reason }));
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const restoring = useRef(false);
  const signingOut = useRef(false);

  const registerHandlers = useCallback(() => {
    setSessionHandlers({
      refresh: async () => {
        if (isClearingSession) throw new ApiError({ kind: "http", status: 401, code: "UNAUTHENTICATED" });
        const startEpoch = sessionEpoch;
        const nextToken = await refreshAccessToken();
        if (isClearingSession || sessionEpoch !== startEpoch) {
          throw new ApiError({ kind: "http", status: 401, code: "UNAUTHENTICATED" });
        }
        storeAccessToken(nextToken);
      },
      onExpired: () => {
        if (isClearingSession) return;
        queryClient.clear();
        leaveSession({ expired: true });
      },
    });
  }, [queryClient]);

  const signIn = useCallback(
    async (request: LoginRequest) => {
      isClearingSession = false;
      const result = await requestLogin(request);
      storeAccessToken(result.accessToken);
      registerHandlers();
      setMe(result.me);
      setError(null);
      setStatus("authenticated");
      return result.me;
    },
    [registerHandlers],
  );

  const restore = useCallback(async () => {
    if (restoring.current || isClearingSession) return;
    restoring.current = true;
    setStatus("restoring");
    setError(null);
    registerHandlers();
    let refreshed = false;
    try {
      const startEpoch = sessionEpoch;
      const nextToken = await refreshAccessToken();
      if (isClearingSession || sessionEpoch !== startEpoch) return;
      storeAccessToken(nextToken);
      refreshed = true;
      const current = await getMe();
      if (isClearingSession) return;
      if (!isStaffMe(current)) throw new ApiError({ kind: "http", status: 403, code: "FORBIDDEN" });
      setMe(current);
      setStatus("authenticated");
    } catch (failure) {
      if (isClearingSession) return;
      const apiError = toApiError(failure);
      if (apiError.status === 401 || apiError.status === 403) {
        setSessionHandlers(null);
        storeAccessToken(null);
        // Nếu refreshAccessToken() đã thành công thì cookie vẫn còn trên trình duyệt: phải gọi logout
        // để xóa cookie httpOnly trước khi chuyển về /dang-nhap, tránh vòng lặp redirect với proxy.ts.
        if (refreshed) {
          try {
            await requestLogout();
          } catch (logoutFailure) {
            setError(toApiError(logoutFailure));
            setStatus("failed");
            return;
          }
        }
        queryClient.clear();
        leaveSession({ expired: apiError.status === 401 });
        return;
      }
      setError(apiError);
      setStatus("failed");
    } finally {
      restoring.current = false;
    }
  }, [queryClient, registerHandlers]);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    isClearingSession = true;
    setSessionHandlers(null);
    storeAccessToken(null);
    broadcastStaffSessionEvent("logout");
    try {
      await requestLogout();
    } catch (failure) {
      // Không xóa được cookie httpOnly khi mất kết nối Next.js: dừng ở trạng thái lỗi thay vì
      // chuyển về /dang-nhap để tránh bị proxy.ts đẩy ngược lại vào ứng dụng.
      setMe(null);
      setError(toApiError(failure));
      setStatus("failed");
      signingOut.current = false;
      isClearingSession = false;
      return;
    }
    queryClient.clear();
    leaveSession({ expired: false });
  }, [queryClient]);

  const clearAfterPasswordChange = useCallback(async () => {
    isClearingSession = true;
    setSessionHandlers(null);
    storeAccessToken(null);
    await queryClient.cancelQueries();
    queryClient.clear();
    broadcastStaffSessionEvent("password-changed");
    await requestClearSession();
    leaveSession({ expired: false, reason: LOGIN_REASON_PASSWORD_CHANGED });
  }, [queryClient]);

  const forceLeaveExpired = useCallback(() => {
    isClearingSession = true;
    setSessionHandlers(null);
    storeAccessToken(null);
    void queryClient.cancelQueries();
    queryClient.clear();
    leaveSession({ expired: true });
  }, [queryClient]);

  const userId = me?.userId;
  const saveFullName = useCallback(async (fullName: string) => {
    await updateMe(fullName);
    if (signingOut.current || isClearingSession) return;
    setMe((current) => current && current.userId === userId ? { ...current, fullName } : current);
  }, [userId]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      me,
      staffRole: me?.staffRole ?? null,
      error,
      signIn,
      restore,
      signOut,
      clearAfterPasswordChange,
      forceLeaveExpired,
      saveFullName,
    }),
    [status, me, error, signIn, restore, signOut, clearAfterPasswordChange, forceLeaveExpired, saveFullName],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (value === null) throw new Error("useSession phải nằm trong SessionProvider.");
  return value;
}
