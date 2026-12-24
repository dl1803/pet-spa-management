"use client";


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
import { AuthSwitchLink } from "@/features/auth/components/auth-switch-link";
import {
  isLoginRejectedError,
  isWrongWebError,
  LOGIN_DEFAULT_VALUES,
  LOGIN_FAILED_MESSAGE,
  LOGIN_WRONG_WEB_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  toLoginRequest,
  validateLoginPhone,
  type LoginFormValues,
} from "@/features/auth/forms";
import { useLogin } from "@/lib/queries/auth";
import {
  AUTH_NOTICE_PARAM,
  AUTH_NOTICE_VALUES,
  getSafeNextPath,
  ROUTES,
  SESSION_EXPIRED_PARAM,
  SESSION_EXPIRED_VALUE,
} from "@/lib/routes";
import { validatePasswordRequired } from "@/lib/validation";

export function LoginScreen() {
  const hydrated = useHydrated();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const isSessionExpired = searchParams.get(SESSION_EXPIRED_PARAM) === SESSION_EXPIRED_VALUE;
  const notice = searchParams.get(AUTH_NOTICE_PARAM);
  const noticeMessage =
    notice === AUTH_NOTICE_VALUES.passwordChanged
      ? "Đã đổi mật khẩu. Vui lòng đăng nhập lại."
      : notice === AUTH_NOTICE_VALUES.passwordReset
        ? "Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới."
        : notice === AUTH_NOTICE_VALUES.accountActivated
          ? "Đã kích hoạt tài khoản. Hãy đăng nhập bằng mật khẩu mới."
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
  const { mutate, isPending, error } = useLogin();

  function onSubmit(values: LoginFormValues) {
    if (isPending) return;

    mutate(toLoginRequest(values), {
      onSuccess: () => {
        router.replace(nextPath ?? ROUTES.home);
      },
    });
  }

  return (
    <AuthLayout>
      <h1 className="text-[clamp(28px,3vw,36px)]">Đăng nhập khách hàng</h1>
      <p className="mt-2 text-muted">Dùng số điện thoại bạn đã đăng ký.</p>

      {noticeMessage && <Alert tone="success" className="mt-4">{noticeMessage}</Alert>}
      {isSessionExpired && <Alert tone="warn" className="mt-4">{SESSION_EXPIRED_MESSAGE}</Alert>}
      {error !== null &&
        (isWrongWebError(error) ? (
          <AuthAlert className="mt-4">{LOGIN_WRONG_WEB_MESSAGE}</AuthAlert>
        ) : isLoginRejectedError(error) ? (
          <AuthAlert className="mt-4">{LOGIN_FAILED_MESSAGE}</AuthAlert>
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
              <AuthSwitchLink href={ROUTES.resetPassword}>Đã có mã đặt lại mật khẩu?</AuthSwitchLink>
            </p>
            <p className="text-xs">
              Liên hệ quản lý tại quầy để xác minh tài khoản và nhận mã.
            </p>
            <p>
              Đã từng đến spa? <AuthSwitchLink href={ROUTES.activate}>Kích hoạt tài khoản</AuthSwitchLink>
            </p>
            <p>
              Chưa có tài khoản? <AuthSwitchLink href={ROUTES.register}>Đăng ký</AuthSwitchLink>
            </p>
          </div>
        </fieldset>
      </form>
    </AuthLayout>
  );
}
