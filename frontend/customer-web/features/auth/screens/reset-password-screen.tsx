import { AccountActionForm } from "@/features/auth/components/account-action-form";

export function ResetPasswordScreen() {
  return (
    <AccountActionForm
      purpose="ResetPassword"
      title="Đặt lại mật khẩu"
      description="Nhập số điện thoại đăng nhập và mã xác minh 8 chữ số do quản lý cấp tại quầy."
      submitLabel="Cập nhật mật khẩu mới"
      guideText="Chưa có mã? Liên hệ quản lý tại quầy để xác minh tài khoản và nhận mã."
    />
  );
}
