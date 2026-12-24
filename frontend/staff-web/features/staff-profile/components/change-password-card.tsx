"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import {
  CHANGE_PASSWORD_CLEAR_FAILED_MESSAGE,
  CHANGE_PASSWORD_DEFAULT_VALUES,
  CHANGE_PASSWORD_SUCCESS_MESSAGE,
  classifyChangePasswordError,
  toChangePasswordRequest,
} from "@/features/staff-profile/password-forms";
import { changePassword } from "@/lib/api/endpoints/accounts";
import { useSession } from "@/lib/auth/session-context";
import {
  ACCOUNT_PASSWORD_HINT,
  validateConfirmNewPassword,
  validateCurrentPassword,
  validateNewPassword,
} from "@/lib/validation";

export function ChangePasswordCard() {
  const { clearAfterPasswordChange, forceLeaveExpired } = useSession();
  const [statusMessage, setStatusMessage] = useState<{ tone: "warn" | "danger" | "success"; text: string } | null>(null);
  const [needsClearRetry, setNeedsClearRetry] = useState(false);
  const [isClearingLocal, setIsClearingLocal] = useState(false);

  const { mutate, isPending } = useMutation({
    mutationFn: changePassword,
    retry: false,
    gcTime: 0,
  });

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    trigger,
    reset,
    formState: { errors },
  } = useForm({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: CHANGE_PASSWORD_DEFAULT_VALUES,
  });

  async function finishClearAndRedirect() {
    setIsClearingLocal(true);
    try {
      await clearAfterPasswordChange();
    } catch {
      setNeedsClearRetry(true);
      setStatusMessage({ tone: "warn", text: CHANGE_PASSWORD_CLEAR_FAILED_MESSAGE });
      setIsClearingLocal(false);
    }
  }

  function handleCancel() {
    reset(CHANGE_PASSWORD_DEFAULT_VALUES);
    setStatusMessage(null);
  }

  function onSubmit(values: typeof CHANGE_PASSWORD_DEFAULT_VALUES) {
    if (isPending || needsClearRetry || isClearingLocal) return;
    setStatusMessage(null);

    mutate(toChangePasswordRequest(values), {
      onSuccess: async () => {
        reset(CHANGE_PASSWORD_DEFAULT_VALUES);
        setStatusMessage({ tone: "success", text: CHANGE_PASSWORD_SUCCESS_MESSAGE });
        await finishClearAndRedirect();
      },
      onError: (failure) => {
        const action = classifyChangePasswordError(failure);
        if (action.kind === "field") {
          setError(action.field, { type: "server", message: action.message }, { shouldFocus: true });
          setStatusMessage({ tone: "danger", text: action.message });
          return;
        }
        if (action.kind === "expired") {
          reset(CHANGE_PASSWORD_DEFAULT_VALUES);
          setStatusMessage({ tone: "warn", text: action.message });
          forceLeaveExpired();
          return;
        }
        if (action.kind === "uncertain") {
          setStatusMessage({ tone: "warn", text: action.message });
          return;
        }
        setStatusMessage({ tone: "danger", text: action.message });
      },
    });
  }

  const formDisabled = isPending || needsClearRetry || isClearingLocal;

  return (
    <section aria-label="Bảo mật và đổi mật khẩu">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Card>
          <CardHeader title="Bảo mật · Đổi mật khẩu" />
          <CardBody>
            <p className="mb-4 text-sm text-muted">
              Xác nhận mật khẩu hiện tại trước khi đặt mật khẩu mới.
            </p>
            <div role="status" aria-live="polite">
              {statusMessage && (
                <Alert tone={statusMessage.tone} className="mb-4">
                  {statusMessage.text}
                </Alert>
              )}
            </div>

            {needsClearRetry ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" onClick={() => void finishClearAndRedirect()} loading={isClearingLocal}>
                  Thử xóa phiên lại
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <Field
                  id="staff-change-current-password"
                  label="Mật khẩu hiện tại"
                  required
                  error={errors.currentPassword?.message}
                >
                  {(control) => (
                    <PasswordInput
                      {...control}
                      autoComplete="current-password"
                      toggleLabel="mật khẩu hiện tại"
                      disabled={formDisabled}
                      {...register("currentPassword", { validate: validateCurrentPassword })}
                    />
                  )}
                </Field>

                <div>
                  <Field
                    id="staff-change-new-password"
                    label="Mật khẩu mới"
                    required
                    error={errors.newPassword?.message}
                  >
                    {(control) => (
                      <PasswordInput
                        {...control}
                        aria-describedby={[control["aria-describedby"], "staff-change-new-password-hint"].filter(Boolean).join(" ")}
                        autoComplete="new-password"
                        toggleLabel="mật khẩu mới"
                        disabled={formDisabled}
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
                  <p id="staff-change-new-password-hint" className="mt-1.5 text-xs text-muted">
                    {ACCOUNT_PASSWORD_HINT}
                  </p>
                </div>

                <Field
                  id="staff-change-confirm-password"
                  label="Xác nhận mật khẩu mới"
                  required
                  error={errors.confirmPassword?.message}
                >
                  {(control) => (
                    <PasswordInput
                      {...control}
                      autoComplete="new-password"
                      toggleLabel="xác nhận mật khẩu mới"
                      disabled={formDisabled}
                      {...register("confirmPassword", {
                        validate: (value) => validateConfirmNewPassword(value, getValues("newPassword")),
                      })}
                    />
                  )}
                </Field>
              </div>
            )}
          </CardBody>
          {!needsClearRetry && (
            <CardFooter className="items-center justify-between">
              <Button variant="secondary" onClick={handleCancel} disabled={formDisabled}>
                Hủy
              </Button>
              <Button type="submit" loading={isPending} disabled={formDisabled}>
                Lưu mật khẩu
              </Button>
            </CardFooter>
          )}
        </Card>
      </form>
    </section>
  );
}
