import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { apiClient, setAccessTokenProvider } from "../lib/api/client.ts";
import { changePassword, completeAccountAction } from "../lib/api/endpoints/accounts.ts";
import { ApiError } from "../lib/api/errors.ts";
import {
  isValidAccountPassword,
  normalizePhone,
  normalizeVerificationCode,
  validateVerificationCode,
} from "../lib/validation.ts";
import { classifyChangePasswordError } from "../features/staff-profile/password-forms.ts";
import { classifyStaffResetError, toStaffResetPasswordRequest } from "../features/auth/account-action-forms.ts";

const requests = [];
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalBaseURL = apiClient.defaults.baseURL;
const originalEnvBaseURL = process.env.NEXT_PUBLIC_API_BASE_URL;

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
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true, writable: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  apiClient.defaults.baseURL = baseUrl;
  process.env.NEXT_PUBLIC_API_BASE_URL = baseUrl;
  setAccessTokenProvider(() => "staff-bearer");
});

after(async () => {
  setAccessTokenProvider(() => null);
  apiClient.defaults.baseURL = originalBaseURL;
  if (originalEnvBaseURL === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
  else process.env.NEXT_PUBLIC_API_BASE_URL = originalEnvBaseURL;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete globalThis.window;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("chuẩn hóa số điện thoại, mã xác minh và mật khẩu mới phía nhân viên", () => {
  assert.equal(normalizePhone("+84 (912) 334-501"), "0912334501");
  assert.equal(normalizeVerificationCode("0099 8877"), "00998877");
  assert.equal(validateVerificationCode("00998877"), true);
  assert.equal(isValidAccountPassword("Staff@2026"), true);
  assert.equal(isValidAccountPassword("Staff 2026"), false);
});

test("completeAccountAction luôn gửi subjectType=Staff, purpose=ResetPassword và không gắn Bearer", async () => {
  requests.length = 0;
  const payload = toStaffResetPasswordRequest({
    phone: "+84 912 334 501",
    code: "0012 3456",
    newPassword: "Staff@2026",
    confirmPassword: "Staff@2026",
  });
  assert.equal(payload.subjectType, "Staff");
  assert.equal(payload.purpose, "ResetPassword");
  assert.equal(payload.userName, "0912334501");
  assert.equal(payload.code, "00123456");

  await changePassword({ currentPassword: "Old@2026", newPassword: "Staff@2026", confirmPassword: "Staff@2026" });
  await completeAccountAction(payload);

  assert.equal(requests[0].authorization, "Bearer staff-bearer");
  assert.equal(requests[1].url, "/api/v1/auth/complete-account-action");
  assert.equal(requests[1].authorization, null);
});

test("phân loại lỗi đổi và đặt lại mật khẩu nhân viên", () => {
  assert.equal(classifyChangePasswordError(new ApiError({ kind: "http", status: 400, code: "CURRENT_PASSWORD_INVALID" })).kind, "field");
  assert.equal(classifyChangePasswordError(new ApiError({ kind: "http", status: 401 })).kind, "expired");
  assert.equal(classifyStaffResetError(new ApiError({ kind: "http", status: 400, code: "CODE_INVALID_OR_EXPIRED" })).kind, "code");
  assert.equal(classifyStaffResetError(new ApiError({ kind: "network" })).kind, "banner");
});
