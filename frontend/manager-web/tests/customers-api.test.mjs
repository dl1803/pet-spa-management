import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { ApiError, getErrorMessage, isForbiddenError } from "../lib/api/errors.ts";
import { apiClient, setAccessTokenProvider } from "../lib/api/client.ts";
import { listCustomers, unlockBooking } from "../lib/api/endpoints/customers.ts";
import {
  customerKeys,
  LOCKED_CUSTOMERS_PAGE_SIZE,
  LOCKED_CUSTOMERS_PARAMS,
} from "../lib/queries/customers.ts";

const requests = [];
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalBaseURL = apiClient.defaults.baseURL;

const customerPage = {
  items: [
    {
      customerId: "8b1c2a9b-0d3e-4f51-8a47-1b2c3d4e5f61",
      fullName: "Hoàng Thị Mai",
      phone: "0908112456",
      email: null,
      isBookingLocked: true,
    },
  ],
  page: 1,
  pageSize: 100,
  total: 1,
};

const server = createServer((incoming, response) => {
  let body = "";
  incoming.on("data", (chunk) => { body += chunk; });
  incoming.on("end", () => {
    const { method, url } = incoming;
    const authorization = incoming.headers.authorization ?? null;
    requests.push({ method, url, authorization, body: body || null });

    if (authorization === "Bearer forbidden-token") {
      response.statusCode = 403;
      response.setHeader("Content-Type", "application/problem+json");
      response.end(JSON.stringify({
        status: 403,
        code: "FORBIDDEN",
        title: "Không có quyền truy cập",
        detail: "Bạn không có quyền thực hiện thao tác này.",
      }));
      return;
    }

    if (method === "GET" && (url === "/api/v1/customers" || url?.startsWith("/api/v1/customers?"))) {
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(customerPage));
      return;
    }

    if (method === "POST" && url?.startsWith("/api/v1/customers/") && url.endsWith("/unlock-booking")) {
      const id = decodeURIComponent(url.slice("/api/v1/customers/".length, -"/unlock-booking".length));
      if (id === "missing") {
        response.statusCode = 404;
        response.setHeader("Content-Type", "application/problem+json");
        response.end(JSON.stringify({
          status: 404,
          code: "NOT_FOUND",
          title: "Không tìm thấy",
          detail: "Không tìm thấy khách hàng.",
        }));
        return;
      }
      if (id === "not-locked") {
        response.statusCode = 409;
        response.setHeader("Content-Type", "application/problem+json");
        response.end(JSON.stringify({
          status: 409,
          code: "CUSTOMER_NOT_LOCKED",
          title: "Khách không bị khóa",
          detail: "Khách hàng này không còn bị khóa tự đặt lịch.",
        }));
        return;
      }
      response.statusCode = 204;
      response.end();
      return;
    }

    response.statusCode = 404;
    response.end();
  });
});

before(async () => {
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true, writable: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  apiClient.defaults.baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
  setAccessTokenProvider(() => "manager-token");
});

after(async () => {
  setAccessTokenProvider(() => null);
  apiClient.defaults.baseURL = originalBaseURL;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete globalThis.window;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("customerKeys: khóa locked bắt đầu bằng khóa gốc customerKeys.all", () => {
  assert.deepEqual(customerKeys.all, ["customers"]);
  const lockedKey = customerKeys.locked(LOCKED_CUSTOMERS_PARAMS);
  assert.deepEqual(lockedKey, ["customers", "locked", { page: 1, pageSize: LOCKED_CUSTOMERS_PAGE_SIZE }]);
  assert.equal(lockedKey[0], customerKeys.all[0]);
});

test("listCustomers: gửi GET /customers?page=1&pageSize=100, không gửi search và trả CustomerPage", async () => {
  requests.length = 0;
  const page = await listCustomers({ page: 1, pageSize: 100 });
  assert.deepEqual(requests, [
    { method: "GET", url: "/api/v1/customers?page=1&pageSize=100", authorization: "Bearer manager-token", body: null },
  ]);
  assert.deepEqual(page, customerPage);
});

test("unlockBooking: POST /customers/{id}/unlock-booking không body, mã hóa id, resolve undefined khi 204", async () => {
  requests.length = 0;
  const result = await unlockBooking("a b/c");
  assert.equal(result, undefined);
  assert.deepEqual(requests, [
    {
      method: "POST",
      url: "/api/v1/customers/a%20b%2Fc/unlock-booking",
      authorization: "Bearer manager-token",
      body: null,
    },
  ]);
});

test("unlockBooking: lỗi 409 CUSTOMER_NOT_LOCKED và 404 NOT_FOUND giữ ApiError", async () => {
  await assert.rejects(unlockBooking("not-locked"), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 409);
    assert.equal(error.code, "CUSTOMER_NOT_LOCKED");
    assert.equal(getErrorMessage(error), "Khách hàng này không còn bị khóa tự đặt lịch.");
    return true;
  });

  await assert.rejects(unlockBooking("missing"), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 404);
    assert.equal(error.code, "NOT_FOUND");
    return true;
  });
});

test("lỗi 403 FORBIDDEN được nhận ra là không có quyền", async () => {
  setAccessTokenProvider(() => "forbidden-token");
  try {
    await assert.rejects(listCustomers({ page: 1, pageSize: 100 }), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 403);
      assert.equal(isForbiddenError(error), true);
      return true;
    });
    await assert.rejects(unlockBooking("c1"), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 403);
      assert.equal(isForbiddenError(error), true);
      return true;
    });
  } finally {
    setAccessTokenProvider(() => "manager-token");
  }
});
