import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { apiClient } from "../lib/api/client.ts";
import { checkOutAppointment } from "../lib/api/endpoints/appointments.ts";
import { ApiError } from "../lib/api/errors.ts";

const APPOINTMENT_ID = "a1000000-0000-4000-8000-000000000008";

const requests = [];
let nextResponse = { status: 200, body: {} };
let originalBaseURL;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

const server = createServer((request, response) => {
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    const url = new URL(request.url, "http://localhost");
    requests.push({
      method: request.method,
      pathname: url.pathname,
      body: Buffer.concat(chunks),
    });
    response.statusCode = nextResponse.status;
    response.setHeader("Content-Type", nextResponse.status >= 400 ? "application/problem+json" : "application/json");
    response.end(JSON.stringify(nextResponse.body));
  });
});

before(async () => {
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true, writable: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  originalBaseURL = apiClient.defaults.baseURL;
  apiClient.defaults.baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  apiClient.defaults.baseURL = originalBaseURL;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete globalThis.window;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

function reply(status, body) {
  requests.length = 0;
  nextResponse = { status, body };
}

test("checkOutAppointment gửi POST /appointments/{id}/check-out không body và trả kết quả khi có hoặc không có phí", async () => {
  reply(200, { status: "Completed", lateFee: 50000 });
  assert.deepEqual(await checkOutAppointment(APPOINTMENT_ID), { status: "Completed", lateFee: 50000 });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "POST");
  assert.equal(requests[0].pathname, `/api/v1/appointments/${APPOINTMENT_ID}/check-out`);
  assert.equal(requests[0].body.length, 0);

  reply(200, { status: "Completed" });
  assert.deepEqual(await checkOutAppointment(APPOINTMENT_ID), { status: "Completed" });
  assert.equal(requests[0].body.length, 0);
});

test("checkOutAppointment khi server trả 409 PAYMENT_NOT_DUE, 409 INVALID_TRANSITION hoặc 404 ném ApiError đúng mã", async () => {
  const cases = [
    { status: 409, code: "PAYMENT_NOT_DUE" },
    { status: 409, code: "INVALID_TRANSITION" },
    { status: 404, code: "NOT_FOUND" },
  ];
  for (const { status, code } of cases) {
    reply(status, { status, code, title: "Lỗi", detail: "Chi tiết" });
    await assert.rejects(
      () => checkOutAppointment(APPOINTMENT_ID),
      (error) => error instanceof ApiError && error.status === status && error.code === code,
    );
  }
});
