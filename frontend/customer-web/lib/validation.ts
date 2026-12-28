
export const FULL_NAME_MAX_LENGTH = 150;
export const EMAIL_MAX_LENGTH = 150;
export const ACCOUNT_PASSWORD_MIN_LENGTH = 8;
export const ACCOUNT_PASSWORD_MAX_LENGTH = 128;

export const FULL_NAME_REQUIRED_MESSAGE = "Vui lòng nhập họ tên.";
export const FULL_NAME_TOO_LONG_MESSAGE = `Họ tên tối đa ${FULL_NAME_MAX_LENGTH} ký tự.`;
export const PHONE_REQUIRED_MESSAGE = "Vui lòng nhập số điện thoại.";
export const PHONE_INVALID_MESSAGE = "Số điện thoại chưa đúng định dạng.";
export const EMAIL_INVALID_MESSAGE = "Email chưa đúng định dạng.";
export const EMAIL_TOO_LONG_MESSAGE = `Email tối đa ${EMAIL_MAX_LENGTH} ký tự.`;
export const PASSWORD_REQUIRED_MESSAGE = "Vui lòng nhập mật khẩu.";
export const CURRENT_PASSWORD_REQUIRED_MESSAGE = "Vui lòng nhập mật khẩu hiện tại.";
export const NEW_PASSWORD_REQUIRED_MESSAGE = "Vui lòng nhập mật khẩu mới.";
export const CONFIRM_NEW_PASSWORD_REQUIRED_MESSAGE = "Vui lòng nhập lại mật khẩu mới.";
export const CONFIRM_NEW_PASSWORD_MISMATCH_MESSAGE = "Mật khẩu xác nhận không khớp.";
export const VERIFICATION_CODE_REQUIRED_MESSAGE = "Vui lòng nhập mã xác minh.";
export const VERIFICATION_CODE_INVALID_MESSAGE = "Mã xác minh phải gồm đúng 8 chữ số.";
export const ACCOUNT_PASSWORD_HINT =
  "Từ 8–128 ký tự, gồm chữ hoa, chữ thường, chữ số và ít nhất một ký tự đặc biệt (không tính khoảng trắng).";

// Số điện thoại: 10 chữ số ASCII, bắt đầu bằng 0 sau khi bỏ khoảng trắng, '.', '-', '(', ')' và đổi đầu '+84' thành '0'.
const PHONE_PATTERN = /^0[0-9]{9}$/;
// Email dạng a@b.c
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Mã xác minh: đúng 8 chữ số ASCII, giữ nguyên số 0 đầu.
const VERIFICATION_CODE_PATTERN = /^[0-9]{8}$/;

export function normalizePhone(value: string) {
  const cleaned = value.replace(/[\s.()-]/g, "");
  return cleaned.startsWith("+84") ? `0${cleaned.slice(3)}` : cleaned;
}

export function normalizeVerificationCode(value: string) {
  return value.replace(/\s+/g, "");
}

export function validatePhone(value: string): true | string {
  const phone = normalizePhone(value);
  if (phone === "") return PHONE_REQUIRED_MESSAGE;
  return PHONE_PATTERN.test(phone) || PHONE_INVALID_MESSAGE;
}

export function validateFullName(value: string): true | string {
  const fullName = value.trim();
  if (fullName === "") return FULL_NAME_REQUIRED_MESSAGE;
  return fullName.length <= FULL_NAME_MAX_LENGTH || FULL_NAME_TOO_LONG_MESSAGE;
}

export function validateOptionalEmail(value: string): true | string {
  const email = value.trim();
  if (email === "") return true;
  if (email.length > EMAIL_MAX_LENGTH) return EMAIL_TOO_LONG_MESSAGE;
  return EMAIL_PATTERN.test(email) || EMAIL_INVALID_MESSAGE;
}

export function validatePasswordRequired(value: string): true | string {
  return value !== "" || PASSWORD_REQUIRED_MESSAGE;
}

export function validateCurrentPassword(value: string): true | string {
  return value !== "" || CURRENT_PASSWORD_REQUIRED_MESSAGE;
}

// Chính sách mật khẩu mới khớp PasswordPolicy.cs: không trim, đếm đơn vị UTF-16, khoảng trắng không tính là ký tự đặc biệt.
export function isValidAccountPassword(value: string): boolean {
  if (value.length < ACCOUNT_PASSWORD_MIN_LENGTH || value.length > ACCOUNT_PASSWORD_MAX_LENGTH) {
    return false;
  }
  let hasUpper = false;
  let hasLower = false;
  let hasDigit = false;
  let hasSymbol = false;

  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x41 && code <= 0x5a) hasUpper = true;
    else if (code >= 0x61 && code <= 0x7a) hasLower = true;
    else if (code >= 0x30 && code <= 0x39) hasDigit = true;
    else if (code > 0x20 && code <= 0x7e) hasSymbol = true;
  }

  return hasUpper && hasLower && hasDigit && hasSymbol;
}

export function validateNewPassword(value: string): true | string {
  if (value === "") return NEW_PASSWORD_REQUIRED_MESSAGE;
  return isValidAccountPassword(value) || ACCOUNT_PASSWORD_HINT;
}

export function validateConfirmNewPassword(value: string, newPassword: string): true | string {
  if (value === "") return CONFIRM_NEW_PASSWORD_REQUIRED_MESSAGE;
  return value === newPassword || CONFIRM_NEW_PASSWORD_MISMATCH_MESSAGE;
}

export function validateVerificationCode(value: string): true | string {
  const code = normalizeVerificationCode(value);
  if (code === "") return VERIFICATION_CODE_REQUIRED_MESSAGE;
  return VERIFICATION_CODE_PATTERN.test(code) || VERIFICATION_CODE_INVALID_MESSAGE;
}

