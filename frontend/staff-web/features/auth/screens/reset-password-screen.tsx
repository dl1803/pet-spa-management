"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  classifyStaffResetError,
  RESET_PASSWORD_DEFAULT_VALUES,
  toStaffResetPasswordRequest,
  type ResetPasswordFormValues,
} from "@/features/auth/account-action-forms";
import { completeAccountAction } from "@/lib/api/endpoints/accounts";
import { LOGIN_REASON_PASSWORD_RESET } from "@/lib/auth/constants";
import { buildLoginPath } from "@/lib/auth/paths";
import { useHydrated } from "@/lib/auth/use-hydrated";
import { ROUTES } from "@/lib/routes";
import {
  ACCOUNT_PASSWORD_HINT,
  normalizeVerificationCode,
  validateConfirmNewPassword,
  validateNewPassword,
  validatePhone,
  validateVerificationCode,
} from "@/lib/validation";

export function ResetPasswordScreen() {
  const hydrated = useHydrated();
  const router = useRouter();
  const [banner, setBanner] = useState<string | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: completeAccountAction,
    retry: false,
    gcTime: 0,
  });

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    trigger,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: RESET_PASSWORD_DEFAULT_VALUES,
  });

  function onSubmit(values: ResetPasswordFormValues) {
    if (isPending) return;
    setBanner(null);

    mutate(toStaffResetPasswordRequest(values), {
      onSuccess: () => {
        reset(RESET_PASSWORD_DEFAULT_VALUES);
        router.replace(buildLoginPath({ reason: LOGIN_REASON_PASSWORD_RESET }));
      },
      onError: (failure) => {
        const result = classifyStaffResetError(failure);
        if (result.kind === "code") {
          setValue("code", "", { shouldValidate: false });
          setError("code", { type: "server", message: result.message }, { shouldFocus: true });
          return;
        }
        if (result.kind === "field") {
          setError(result.field, { type: "server", message: result.message }, { shouldFocus: true });
          return;
        }
        setBanner(result.message);
      },
    });
  }

  return (
    <AuthLayout>
      <h1 className="text-center text-[30px]">Đặt lại mật khẩu nhân viên</h1>
      <p className="mt-2 text-center text-muted">
        Nhập số điện thoại đăng nhập và mã xác minh 8 chữ số do quản lý cấp tại quầy.
      </p>

      <div role="status" aria-live="polite">
        {banner && <Alert tone="danger" className="mt-4">{banner}</Alert>}
      </div>

      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6">
        <fieldset disabled={!hydrated || isPending} className="flex min-w-0 flex-col gap-4">
          <Field id="staff-reset-phone" label="Số điện thoại đăng nhập" required error={errors.phone?.message}>
            {(control) => (
              <Input
                {...control}
                prefixIcon="phone"
                type="tel"
                inputMode="tel"
                autoComplete="username"
                {...register("phone", { validate: validatePhone })}
              />
            )}
          </Field>

          <div>
            <Field
              id="staff-reset-code"
              label="Mã xác minh 8 chữ số"
              required
              error={errors.code?.message}
            >
              {(control) => (
                <Input
                  {...control}
                  aria-describedby={[control["aria-describedby"], "staff-reset-code-hint"].filter(Boolean).join(" ")}
                  prefixIcon="key"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={12}
                  {...register("code", {
                    validate: validateVerificationCode,
                    onChange: (event) => {
                      const cleaned = normalizeVerificationCode(event.target.value);
                      if (cleaned !== event.target.value) {
                        setValue("code", cleaned.slice(0, 8), { shouldValidate: false });
                      }
                    },
                  })}
                />
              )}
            </Field>
            <p id="staff-reset-code-hint" className="mt-1.5 text-xs text-muted">
              Giữ nguyên số 0 ở đầu (nếu có). Mã có hiệu lực trong 15 phút.
            </p>
          </div>

          <div>
            <Field
              id="staff-reset-new-password"
              label="Mật khẩu mới"
              required
              error={errors.newPassword?.message}
            >
              {(control) => (
                <PasswordInput
                  {...control}
                  aria-describedby={[control["aria-describedby"], "staff-reset-new-password-hint"].filter(Boolean).join(" ")}
                  autoComplete="new-password"
                  toggleLabel="mật khẩu mới"
                  {...register("newPassword", {
                    validate: validateNewPassword,
                    onChange: () => {
                      if (getValues("confirmPassword") !== "") {
                        void trigger("confirmPassword");
                      }
                    },
                  })}
                />
              )}
            </Field>
            <p id="staff-reset-new-password-hint" className="mt-1.5 text-xs text-muted">
              {ACCOUNT_PASSWORD_HINT}
            </p>
          </div>

          <Field
            id="staff-reset-confirm-password"
            label="Xác nhận mật khẩu mới"
            required
            error={errors.confirmPassword?.message}
          >
            {(control) => (
              <PasswordInput
                {...control}
                autoComplete="new-password"
                toggleLabel="xác nhận mật khẩu mới"
                {...register("confirmPassword", {
                  validate: (value) => validateConfirmNewPassword(value, getValues("newPassword")),
                })}
              />
            )}
          </Field>

          <Button type="submit" size="lg" block loading={isPending}>
            Cập nhật mật khẩu mới
          </Button>

          <p className="text-center text-xs text-muted">
            Liên hệ quản lý tại quầy để xác minh tài khoản và nhận mã.
          </p>

          <p className="text-center text-sm">
            <Link href={ROUTES.login} className="font-semibold text-lagoon-700 hover:underline">
              Quay lại đăng nhập
            </Link>
          </p>
        </fieldset>
      </form>
    </AuthLayout>
  );
}
