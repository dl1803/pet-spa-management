"use client";

import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { useToast } from "@/components/feedback/toast";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ChangePasswordCard } from "@/features/staff-profile/components/change-password-card";
import { getErrorMessage } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session-context";
import { STAFF_ROLE_LABELS } from "@/lib/labels";
import { validateFullName } from "@/lib/validation";

export function StaffProfileScreen() {
  const { me, staffRole, saveFullName, signOut } = useSession();
  const { showSuccess } = useToast();
  const { register, handleSubmit, setError, reset, formState: { errors, isDirty, isSubmitting } } = useForm({
    defaultValues: { fullName: me?.fullName ?? "" },
  });

  // Khung nhân viên đã lấy hồ sơ từ GET /me khi đăng nhập hoặc khôi phục phiên.
  if (!me || !staffRole) return null;

  const role = STAFF_ROLE_LABELS[staffRole];

  return (
    <>
      <PageHeader title="Hồ sơ cá nhân" description="Thông tin tài khoản nhân viên của bạn." />
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader title="Thông tin cá nhân" />
            <CardBody>
              <form
                noValidate
                className="grid gap-4"
                onSubmit={handleSubmit(async ({ fullName }) => {
                  const name = fullName.trim();
                  if (name === (me.fullName ?? "")) {
                    reset({ fullName: name });
                    return;
                  }
                  try {
                    await saveFullName(name);
                    reset({ fullName: name });
                    showSuccess("Đã cập nhật hồ sơ cá nhân.");
                  } catch (error) {
                    setError("root.server", { message: getErrorMessage(error) });
                  }
                })}
              >
                {errors.root?.server && <Alert tone="danger">{errors.root.server.message}</Alert>}
                <Field id="staff-full-name" label="Họ tên" required error={errors.fullName?.message}>
                  {(control) => (
                    <Input {...control} {...register("fullName", { validate: validateFullName })}
                      autoComplete="name" disabled={isSubmitting} />
                  )}
                </Field>
                <div>
                  <Field id="staff-username" label="Số điện thoại">
                    {(control) => <Input {...control} value={me.userName} readOnly aria-describedby="staff-username-help" />}
                  </Field>
                  <p id="staff-username-help" className="mt-1.5 text-xs text-muted">
                    Số điện thoại được dùng làm tên đăng nhập.
                  </p>
                </div>
                <div>
                  <Field id="staff-role" label="Vai trò">
                    {(control) => <Input {...control} value={role} readOnly aria-describedby="staff-role-help" />}
                  </Field>
                  <p id="staff-role-help" className="mt-1.5 text-xs text-muted">Do quản lý thiết lập.</p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" disabled={!isDirty || isSubmitting}
                    onClick={() => reset({ fullName: me.fullName ?? "" })}>Hủy bỏ</Button>
                  <Button type="submit" disabled={!isDirty} loading={isSubmitting}>Lưu thay đổi</Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <ChangePasswordCard />
        </div>
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-apricot-100 text-apricot-700">
                <Icon name="user" className="size-6" />
              </span>
              <div className="min-w-0">
                <p className="break-words font-semibold">{me.fullName || me.userName}</p>
                <span className="mt-1 inline-flex rounded-label bg-apricot-50 px-2.5 py-1 text-xs font-medium text-apricot-700">
                  {role}
                </span>
              </div>
            </div>
            <div className="mt-4 border-t border-line-soft pt-4">
              <Button variant="danger" disabled={isSubmitting} onClick={() => void signOut()}>
                <Icon name="logout" /> Đăng xuất
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
