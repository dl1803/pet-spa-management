import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../lib/api/errors.ts";
import {
  describeActivateCustomerSuccess,
  describeUnlockBookingSuccess,
  getCustomerAvailableActions,
} from "../features/customers/account-matrix.ts";
import {
  clampDirectoryPage,
  hasActiveDirectoryFilters,
  toDirectoryQueryParams,
} from "../features/customers/directory-state.ts";
import {
  formatCodeExpiryVietnam,
  getIssueCodeErrorState,
  isCodeExpired,
  maskVerificationCode,
} from "../features/account-actions/code-utils.ts";

test("ma trận thao tác khách hàng cho cả 6 tổ hợp accountStatus × isBookingLocked", () => {
  assert.deepEqual(getCustomerAvailableActions({ accountStatus: "WalkIn", isBookingLocked: false }), {
    canIssueActivation: true,
    canIssueResetPassword: false,
    canDeactivateLogin: false,
    canActivateLogin: false,
    canUnlockBooking: false,
    resetUnavailableReason: "Hồ sơ vãng lai chưa có tài khoản. Hãy dùng nút Kích hoạt tài khoản.",
  });
  assert.equal(getCustomerAvailableActions({ accountStatus: "WalkIn", isBookingLocked: true }).canUnlockBooking, true);
  assert.equal(getCustomerAvailableActions({ accountStatus: "WalkIn", isBookingLocked: true }).canIssueActivation, true);

  assert.equal(getCustomerAvailableActions({ accountStatus: "Active", isBookingLocked: false }).canIssueResetPassword, true);
  assert.equal(getCustomerAvailableActions({ accountStatus: "Active", isBookingLocked: false }).canDeactivateLogin, true);
  assert.equal(getCustomerAvailableActions({ accountStatus: "Active", isBookingLocked: true }).canUnlockBooking, true);

  const disabledLocked = getCustomerAvailableActions({ accountStatus: "Disabled", isBookingLocked: true });
  assert.equal(disabledLocked.canIssueResetPassword, false);
  assert.equal(disabledLocked.canActivateLogin, true);
  assert.equal(disabledLocked.canUnlockBooking, true);
  assert.ok(disabledLocked.resetUnavailableReason);
});

test("thông báo khi mở đăng nhập và gỡ khóa đặt lịch tách riêng hai quyền", () => {
  assert.equal(describeActivateCustomerSuccess(true), "Đã mở đăng nhập. Khách vẫn bị khóa tự đặt lịch.");
  assert.equal(describeUnlockBookingSuccess("Disabled"), "Đã gỡ khóa tự đặt lịch. Khách vẫn đang bị khóa đăng nhập.");
});

test("danh bạ khách hàng: kết hợp bộ lọc AND, bỏ giá trị mặc định và kẹp trang hợp lệ", () => {
  assert.deepEqual(
    toDirectoryQueryParams({ search: " 0903 ", accountStatus: "all", bookingLock: "all", page: 1 }, 20),
    { search: "0903", page: 1, pageSize: 20 },
  );
  assert.deepEqual(
    toDirectoryQueryParams({ search: "", accountStatus: "Disabled", bookingLock: "locked", page: 2 }, 20),
    { accountStatus: "Disabled", isBookingLocked: true, page: 2, pageSize: 20 },
  );
  assert.equal(hasActiveDirectoryFilters({ search: "", accountStatus: "all", bookingLock: "all" }), false);
  assert.equal(clampDirectoryPage(4, 25, 20), 2);
  assert.equal(clampDirectoryPage(3, 0, 20), 1);
});

test("hộp thoại cấp mã: che mã mặc định, phát hiện hết hạn và ánh xạ lỗi", () => {
  assert.equal(maskVerificationCode("01234567"), "••••••••");
  assert.equal(isCodeExpired("2026-12-24T03:00:00Z", Date.parse("2026-12-24T03:00:01Z")), true);
  assert.equal(isCodeExpired("2026-12-24T03:15:00Z", Date.parse("2026-12-24T03:00:00Z")), false);
  assert.match(formatCodeExpiryVietnam("2026-12-24T03:15:00Z"), /10:15:00/);

  assert.equal(
    getIssueCodeErrorState(new ApiError({ kind: "http", status: 409, code: "ACCOUNT_DISABLED" })).shouldRefreshTarget,
    true,
  );
  assert.equal(
    getIssueCodeErrorState(new ApiError({ kind: "http", status: 401 })).isUnauthenticated,
    true,
  );
});
