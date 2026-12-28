"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { useHydrated } from "@/lib/auth/use-hydrated";
import { Alert } from "@/components/feedback/alert";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  isLoginRejectedError,
  isWrongWebError,
  LOGIN_DEFAULT_VALUES,
  toLoginRequest,
  validateLoginPhone,
  type LoginFormValues,
} from "@/features/auth/forms";
import {
  LOGIN_FAILED_MESSAGE,
  LOGIN_REASON_EXPIRED,
  LOGIN_REASON_PASSWORD_CHANGED,
  LOGIN_REASON_PASSWORD_RESET,
  LOGIN_WRONG_WEB_MESSAGE,
  PASSWORD_CHANGED_MESSAGE,
  PASSWORD_RESET_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
} from "@/lib/auth/constants";
import { getLandingPath } from "@/lib/auth/paths";
import { useSession } from "@/lib/auth/session-context";
import { ROUTES } from "@/lib/routes";
import { validatePasswordRequired } from "@/lib/validation";

export function LoginScreen() {
  const hydrated = useHydrated();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn } = useSession();
  const next = searchParams.get("next");
  const reason = searchParams.get("reason");
  const sessionExpired = reason === LOGIN_REASON_EXPIRED;
  const noticeMessage =
    reason === LOGIN_REASON_PASSWORD_CHANGED
      ? PASSWORD_CHANGED_MESSAGE
      : reason === LOGIN_REASON_PASSWORD_RESET
        ? PASSWORD_RESET_MESSAGE
        : null;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: LOGIN_DEFAULT_VALUES,
  });
  const { mutate, isPending, error } = useMutation({ mutationFn: signIn });

  function onSubmit(values: LoginFormValues) {
    if (isPending) return;
    mutate(toLoginRequest(values), {
      onSuccess: (loggedInMe) => router.replace(getLandingPath(next, loggedInMe.staffRole)),
    });
  }

  return (
    <AuthLayout>
      <h1 className="text-center text-[32px]">Đăng nhập nhân viên</h1>
      <p className="mt-2 text-center text-muted">Dành cho lễ tân và nhân viên spa.</p>

      {noticeMessage && error === null && (
        <Alert tone="success" className="mt-4">
          {noticeMessage}
        </Alert>
      )}
      {sessionExpired && error === null && (
        <Alert tone="info" className="mt-4">
          {SESSION_EXPIRED_MESSAGE}
        </Alert>
      )}
      {error !== null &&
        (isLoginRejectedError(error) ? (
          <AuthAlert className="mt-4">{LOGIN_FAILED_MESSAGE}</AuthAlert>
        ) : isWrongWebError(error) ? (
          <AuthAlert className="mt-4">{LOGIN_WRONG_WEB_MESSAGE}</AuthAlert>
        ) : (
          <ErrorAlert error={error} className="mt-4" />
        ))}

      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6">
        <fieldset disabled={!hydrated} className="flex min-w-0 flex-col gap-4">
          <Field id="login-phone" label="Số điện thoại" error={errors.phone?.message}>
            {(control) => (
              <Input
                {...control}
                prefixIcon="phone"
                type="tel"
                inputMode="tel"
                autoComplete="username"
                {...register("phone", { validate: validateLoginPhone })}
              />
            )}
          </Field>

          <Field id="login-password" label="Mật khẩu" error={errors.password?.message}>
            {(control) => (
              <Input
                {...control}
                prefixIcon="key"
                type="password"
                autoComplete="current-password"
                {...register("password", { validate: validatePasswordRequired })}
              />
            )}
          </Field>

          <Button type="submit" size="lg" block loading={isPending}>
            Đăng nhập
          </Button>

          <div className="space-y-2 text-center text-sm text-muted">
            <p>
              <Link href={ROUTES.resetPassword} className="font-semibold text-lagoon-700 hover:underline">
                Đã có mã đặt lại mật khẩu?
              </Link>
            </p>
            <p className="text-xs">Liên hệ quản lý tại quầy để xác minh tài khoản và nhận mã.</p>
          </div>
        </fieldset>
      </form>
    </AuthLayout>
  );
}
