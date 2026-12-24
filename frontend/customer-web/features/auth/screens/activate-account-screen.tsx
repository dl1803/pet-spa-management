import { AccountActionForm } from "@/features/auth/components/account-action-form";

export function ActivateAccountScreen() {
  return (
    <AccountActionForm
      purpose="Activate"
      title="Kích hoạt tài khoản"
      description="Dành cho khách từng sử dụng dịch vụ tại quầy. Toàn bộ thú cưng và lịch hẹn cũ sẽ được giữ nguyên."
      submitLabel="Kích hoạt và đặt mật khẩu"
      guideText="Chưa có mã kích hoạt? Liên hệ quản lý tại quầy để đối chiếu hồ sơ và nhận mã."
    />
  );
}
