import type { CustomerDetail } from "@/lib/api/types";

export type CustomerAvailableActions = {
  canIssueActivation: boolean;
  canIssueResetPassword: boolean;
  canDeactivateLogin: boolean;
  canActivateLogin: boolean;
  canUnlockBooking: boolean;
  resetUnavailableReason: string | null;
};

// Ma trận thao tác hợp lệ theo 2 trục độc lập: accountStatus và isBookingLocked.
export function getCustomerAvailableActions(
  customer: Pick<CustomerDetail, "accountStatus" | "isBookingLocked">,
): CustomerAvailableActions {
  if (customer.accountStatus === "WalkIn") {
    return {
      canIssueActivation: true,
      canIssueResetPassword: false,
      canDeactivateLogin: false,
      canActivateLogin: false,
      canUnlockBooking: customer.isBookingLocked,
      resetUnavailableReason: "Hồ sơ vãng lai chưa có tài khoản. Hãy dùng nút Kích hoạt tài khoản.",
    };
  }

  if (customer.accountStatus === "Active") {
    return {
      canIssueActivation: false,
      canIssueResetPassword: true,
      canDeactivateLogin: true,
      canActivateLogin: false,
      canUnlockBooking: customer.isBookingLocked,
      resetUnavailableReason: null,
    };
  }

  // Disabled
  return {
    canIssueActivation: false,
    canIssueResetPassword: false,
    canDeactivateLogin: false,
    canActivateLogin: true,
    canUnlockBooking: customer.isBookingLocked,
    resetUnavailableReason:
      "Tài khoản đang bị khóa đăng nhập nên không thể cấp mã đặt lại. Cần xử lý lý do khóa trước, không gộp mở khóa và cấp mã.",
  };
}

export function describeActivateCustomerSuccess(isBookingLocked: boolean): string {
  if (isBookingLocked) {
    return "Đã mở đăng nhập. Khách vẫn bị khóa tự đặt lịch.";
  }
  return "Đã mở lại đăng nhập cho khách hàng.";
}

export function describeUnlockBookingSuccess(accountStatus: CustomerDetail["accountStatus"]): string {
  if (accountStatus === "Disabled") {
    return "Đã gỡ khóa tự đặt lịch. Khách vẫn đang bị khóa đăng nhập.";
  }
  if (accountStatus === "WalkIn") {
    return "Đã gỡ khóa tự đặt lịch. Hồ sơ vẫn là khách vãng lai chưa kích hoạt tài khoản.";
  }
  return "Đã gỡ khóa tự đặt lịch.";
}
