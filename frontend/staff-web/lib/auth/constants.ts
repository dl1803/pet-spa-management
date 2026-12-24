// Dùng chung cho route handler (server), proxy.ts và trình duyệt: không import gì của React.

export const REFRESH_COOKIE_NAME = "ps_staff_rt";
// Thời hạn cookie bằng thời hạn refresh token của backend (Jwt__RefreshTokenDays = 7).
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export const SESSION_API_BASE = "/api/session";

export const LOGIN_FAILED_MESSAGE = "Thông tin đăng nhập không đúng.";
export const LOGIN_WRONG_WEB_MESSAGE = "Tài khoản không có quyền truy cập web này";
export const SESSION_EXPIRED_MESSAGE = "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.";
export const PASSWORD_CHANGED_MESSAGE = "Đã đổi mật khẩu. Vui lòng đăng nhập lại.";
export const PASSWORD_RESET_MESSAGE = "Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.";

// Giá trị của tham số ?reason= trên /dang-nhap.
export const LOGIN_REASON_EXPIRED = "expired";
export const LOGIN_REASON_PASSWORD_CHANGED = "password-changed";
export const LOGIN_REASON_PASSWORD_RESET = "password-reset";
