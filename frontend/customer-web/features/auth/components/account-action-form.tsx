"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthSwitchLink } from "@/features/auth/components/auth-switch-link";
import {
  ACCOUNT_ACTION_DEFAULT_VALUES,
  classifyAccountActionError,
  toCompleteAccountActionRequest,
  type AccountActionFormValues,
} from "@/features/auth/account-action-forms";
import type { AccountChallengePurpose } from "@/lib/api/types";
import { useHydrated } from "@/lib/auth/use-hydrated";
import { useCompleteAccountAction } from "@/lib/queries/auth";
import { AUTH_NOTICE_PARAM, AUTH_NOTICE_VALUES, ROUTES, withQuery } from "@/lib/routes";
import {
  ACCOUNT_PASSWORD_HINT,
  normalizeVerificationCode,
  validateConfirmNewPassword,
  validateNewPassword,
  validatePhone,
  validateVerificationCode,
} from "@/lib/validation";

type AccountActionFormProps = {
  purpose: AccountChallengePurpose;
  title: string;
  description: string;
  submitLabel: string;
  guideText: string;
};

export function AccountActionForm({
  purpose,
  title,
  description,
  submitLabel,
  guideText,
}: AccountActionFormProps) {
  const hydrated = useHydrated();
  const router = useRouter();
  const { mutate, isPending } = useCompleteAccountAction();
  const [banner, setBanner] = useState<{ tone: "warn" | "danger"; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    trigger,
    reset,
    formState: { errors },
  } = useForm<AccountActionFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: ACCOUNT_ACTION_DEFAULT_VALUES,
  });

  function onSubmit(values: AccountActionFormValues) {
    if (isPending) return;
    setBanner(null);

    mutate(toCompleteAccountActionRequest(values, "Customer", purpose), {
      onSuccess: () => {
        reset(ACCOUNT_ACTION_DEFAULT_VALUES);
        const notice = purpose === "Activate" ? AUTH_NOTICE_VALUES.accountActivated : AUTH_NOTICE_VALUES.passwordReset;
        router.replace(withQuery(ROUTES.login, { [AUTH_NOTICE_PARAM]: notice }));
      },
      onError: (failure) => {
        const result = classifyAccountActionError(failure);
        if (result.kind === "code") {
          setValue("code", "", { shouldValidate: false });
          setError("code", { type: "server", message: result.message }, { shouldFocus: true });
          return;
        }
        if (result.kind === "field") {
          setError(result.field, { type: "server", message: result.message }, { shouldFocus: true });
          return;
        }
        setBanner({ tone: "danger", text: result.message });
      },
    });
  }

  return (
    <AuthLayout>
      <h1 className="text-[clamp(26px,3vw,34px)]">{title}</h1>
      <p className="mt-2 text-muted">{description}</p>

      <div role="status" aria-live="polite">
        {banner && <Alert tone={banner.tone} className="mt-4">{banner.text}</Alert>}
      </div>

      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6">
        <fieldset disabled={!hydrated || isPending} className="flex min-w-0 flex-col gap-4">
          <Field id="action-phone" label="Số điện thoại đăng nhập" required error={errors.phone?.message}>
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

          <Field
            id="action-code"
            label="Mã xác minh 8 chữ số"
            required
            hint="Giữ nguyên số 0 ở đầu (nếu có). Mã có hiệu lực trong 15 phút."
            error={errors.code?.message}
          >
            {(control) => (
              <Input
                {...control}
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

          <Field
            id="action-new-password"
            label="Mật khẩu mới"
            required
            hint={ACCOUNT_PASSWORD_HINT}
            error={errors.newPassword?.message}
          >
            {(control) => (
              <PasswordInput
                {...control}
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

          <Field
            id="action-confirm-password"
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
            {submitLabel}
          </Button>

          <p className="text-center text-xs text-muted">{guideText}</p>

          <p className="text-center text-muted">
            <AuthSwitchLink href={ROUTES.login}>Quay lại đăng nhập</AuthSwitchLink>
          </p>
        </fieldset>
      </form>
    </AuthLayout>
  );
}
