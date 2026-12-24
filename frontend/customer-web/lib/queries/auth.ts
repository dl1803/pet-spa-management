import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  changePassword,
  completeAccountAction,
  loginSession,
  logoutSession,
  register,
} from "@/lib/api/endpoints/auth";
import type {
  ChangePasswordRequest,
  CompleteAccountActionRequest,
  LoginRequest,
  RegisterRequest,
} from "@/lib/api/types";
import { beginClearingSession, broadcastSessionEvent, setAccessToken } from "@/lib/auth/session";
import { ROUTES } from "@/lib/routes";
import { meKeys } from "./me";

export function useRegister() {
  return useMutation({ mutationFn: (request: RegisterRequest) => register(request) });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: LoginRequest) => loginSession(request),
    onSuccess: ({ accessToken, me }) => {
      setAccessToken(accessToken);
      queryClient.setQueryData(meKeys.all, me);
    },
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      beginClearingSession();
      await logoutSession();
      broadcastSessionEvent("logout");
    },
    // Dù thành công hay lỗi đều tải hẳn trang đăng nhập để xóa access token và bộ đệm (cookie đã bị route handler xóa).
    onSettled: () => {
      window.location.replace(ROUTES.login);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (request: ChangePasswordRequest) => changePassword(request),
    retry: false,
    gcTime: 0,
  });
}

export function useCompleteAccountAction() {
  return useMutation({
    mutationFn: (request: CompleteAccountActionRequest) => completeAccountAction(request),
    retry: false,
    gcTime: 0,
  });
}

