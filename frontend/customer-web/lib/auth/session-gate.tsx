"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toApiError } from "@/lib/api/errors";
import { useMe } from "@/lib/queries/me";
import { AUTH_NOTICE_PARAM, AUTH_NOTICE_VALUES, ROUTES, withQuery } from "@/lib/routes";
import { clearAccessToken, expireSession, subscribeSessionEvents } from "./session";

function SessionSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Đang kiểm tra phiên đăng nhập…</span>
      <Skeleton className="h-8 w-60 rounded-[10px]" />
      <Skeleton className="h-40 rounded-[10px]" />
    </div>
  );
}

// Chỉ hiện nội dung khi đã có phiên hợp lệ (GET /me thành công). Lần đầu tải trang sẽ làm mới bằng cookie.
export function SessionGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, error, isFetching, refetch } = useMe();
  const isUnauthenticated = error !== null && toApiError(error).status === 401;

  useEffect(() => {
    if (isUnauthenticated) void expireSession();
  }, [isUnauthenticated]);

  // Đồng bộ đăng xuất / đổi mật khẩu từ tab khác và chặn bfcache hiển thị lại hồ sơ cũ khi nhấn Quay lại.
  useEffect(() => {
    const unsubscribe = subscribeSessionEvents((event) => {
      clearAccessToken();
      void queryClient.cancelQueries();
      queryClient.clear();
      const target = event === "password-changed"
        ? withQuery(ROUTES.login, { [AUTH_NOTICE_PARAM]: AUTH_NOTICE_VALUES.passwordChanged })
        : ROUTES.login;
      window.location.replace(target);
    });

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        window.location.reload();
      }
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [queryClient]);

  if (data !== undefined) return <>{children}</>;

  if (error !== null && !isUnauthenticated) {
    return (
      <div>
        <ErrorAlert error={error} />
        <div className="mt-4">
          <Button variant="secondary" onClick={() => void refetch()} disabled={isFetching}>
            Thử lại
          </Button>
        </div>
      </div>
    );
  }

  return <SessionSkeleton />;
}

