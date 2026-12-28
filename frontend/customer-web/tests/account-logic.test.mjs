import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { apiClient, setAccessTokenProvider } from "../lib/api/client.ts";
import { completeAccountAction, changePassword } from "../lib/api/endpoints/auth.ts";
import { ApiError, ERROR_MESSAGES, getRateLimitMessage, parseRetryAfterSeconds } from "../lib/api/errors.ts";
import { getSafeNextPath } from "../lib/routes.ts";
import {
  isValidAccountPassword,
  normalizePhone,
  normalizeVerificationCode,
  validateConfirmNewPassword,
  validateCurrentPassword,
  validateNewPassword,
  validatePhone,
  validateVerificationCode,
} from "../lib/validation.ts";
import { classifyChangePasswordError } from "../features/profile/password-forms.ts";
import { classifyAccountActionError } from "../features/auth/account-action-forms.ts";

const requests = [];
const originalBaseURL = apiClient.defaults.baseURL;

const server = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => { body += chunk; });
  req.on("end", () => {
    requests.push({
      method: req.method,
      url: req.url,
      authorization: req.headers.authorization ?? null,
      body: body ? JSON.parse(body) : null,
    });
    res.statusCode = 204;
    res.end();
  });
});

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  apiClient.defaults.baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
  setAccessTokenProvider(() => "stale-bearer-token");
});

after(async () => {
  setAccessTokenProvider(() => null);
  apiClient.defaults.baseURL = originalBaseURL;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("normalizePhone và validatePhone khớp quy tắc PhoneNumber backend", () => {
  assert.equal(normalizePhone("+84 (903) 412-678"), "0903412678");
  assert.equal(normalizePhone("0903.412.678"), "0903412678");
  assert.equal(validatePhone("+84 903 412 678"), true);
  assert.notEqual(validatePhone("12345"), true);
});

test("kiểm tra mật khẩu mới: 8-128 UTF-16, không tính khoảng trắng là ký tự đặc biệt, không trim", () => {
  assert.equal(validateCurrentPassword("abc"), true);
  assert.notEqual(validateCurrentPassword(""), true);

  assert.equal(isValidAccountPassword("Abcdef1!"), true);
  assert.equal(isValidAccountPassword("Abcdef1 "), false);
  assert.equal(isValidAccountPassword("Abc1!"), false);
  assert.equal(isValidAccountPassword("abcdef1!"), false);
  assert.equal(isValidAccountPassword("ABCDEF1!"), false);
  assert.equal(isValidAccountPassword("Abcdefg!"), false);
  assert.equal(isValidAccountPassword(`Ab1!${"x".repeat(124)}`), true);
  assert.equal(isValidAccountPassword(`Ab1!${"x".repeat(125)}`), false);
  assert.equal(validateNewPassword("Abcdef1! "), true);
  assert.equal(validateConfirmNewPassword("Abcdef1!", "Abcdef1! "), "Mật khẩu xác nhận không khớp.");
});

test("mã xác minh giữ nguyên số 0 đầu và chỉ nhận đúng 8 chữ số ASCII", () => {
  assert.equal(normalizeVerificationCode("0123 4567"), "01234567");
  assert.equal(validateVerificationCode("01234567"), true);
  assert.equal(validateVerificationCode("0123 4567"), true);
  assert.notEqual(validateVerificationCode("1234567"), true);
  assert.notEqual(validateVerificationCode("0123456a"), true);
});

test("getSafeNextPath loại trừ /dat-lai-mat-khau và /kich-hoat", () => {
  assert.equal(getSafeNextPath("/dat-lai-mat-khau"), null);
  assert.equal(getSafeNextPath("/kich-hoat"), null);
  assert.equal(getSafeNextPath("/dat-lai-mat-khau?x=1"), null);
  assert.equal(getSafeNextPath("/ho-so"), "/ho-so");
});

test("Retry-After: đọc giây hợp lệ, thiếu header thì không đếm ngược giả", () => {
  assert.equal(parseRetryAfterSeconds({ "retry-after": "45" }), 45);
  assert.equal(parseRetryAfterSeconds({ "Retry-After": "120" }), 120);
  assert.equal(parseRetryAfterSeconds({ "retry-after": "invalid" }), null);
  assert.equal(getRateLimitMessage(new ApiError({ kind: "http", status: 429, retryAfterSeconds: 30 })), "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 30 giây.");
  assert.equal(getRateLimitMessage(new ApiError({ kind: "http", status: 429 })), ERROR_MESSAGES.rateLimited);
});

test("phân loại lỗi đổi mật khẩu và hoàn tất mã xác minh", () => {
  assert.equal(
    classifyChangePasswordError(new ApiError({ kind: "http", status: 400, code: "CURRENT_PASSWORD_INVALID" })).kind,
    "field",
  );
  assert.equal(
    classifyChangePasswordError(new ApiError({ kind: "http", status: 401, code: "UNAUTHENTICATED" })).kind,
    "expired",
  );
  assert.equal(
    classifyChangePasswordError(new ApiError({ kind: "network" })).kind,
    "uncertain",
  );

  const codeErr = classifyAccountActionError(new ApiError({ kind: "http", status: 400, code: "CODE_INVALID_OR_EXPIRED" }));
  assert.equal(codeErr.kind, "code");
  assert.equal(codeErr.clearCode, true);

  assert.equal(
    classifyAccountActionError(new ApiError({ kind: "http", status: 400, code: "PASSWORD_REUSED" })).kind,
    "field",
  );
  assert.equal(
    classifyAccountActionError(new ApiError({ kind: "http", status: 409, code: "DUPLICATE_CONTACT" })).kind,
    "banner",
  );
});

test("changePassword gửi Bearer, completeAccountAction không gửi kèm phiên cũ", async () => {
  requests.length = 0;
  await changePassword({ currentPassword: "Old1!password", newPassword: "New1!password", confirmPassword: "New1!password" });
  await completeAccountAction({
    userName: "0903412678",
    subjectType: "Customer",
    purpose: "Activate",
    code: "01234567",
    newPassword: "New1!password",
    confirmPassword: "New1!password",
  });

  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "/api/v1/auth/change-password");
  assert.equal(requests[0].authorization, "Bearer stale-bearer-token");
  assert.equal(requests[1].url, "/api/v1/auth/complete-account-action");
  assert.equal(requests[1].authorization, null);
  assert.equal(requests[1].body.code, "01234567");
});
