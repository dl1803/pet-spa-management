import { loadRecentAppointments } from "../features/reception-customers/recent.ts";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { apiClient } from "../lib/api/client.ts";
import { ApiError, isForbiddenError } from "../lib/api/errors.ts";
import { getAppointment, listAppointments } from "../lib/api/endpoints/appointments.ts";
import { appointmentKeys, IN_STAY_LIST_PARAMS } from "../lib/queries/appointments.ts";
import { loadReceptionAppointments } from "../features/reception-appointments/list.ts";

const requests = [];
let nextResponse = { status: 200, body: {} };
let originalBaseURL;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

const server = createServer((request, response) => {
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    const url = new URL(request.url, "http://localhost");
    const raw = Buffer.concat(chunks).toString("utf8");
    requests.push({
      method: request.method,
      pathname: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: raw === "" ? null : JSON.parse(raw),
    });
    const result = typeof nextResponse === "function" ? nextResponse(url.searchParams) : nextResponse;
    response.statusCode = result.status;
    response.setHeader("Content-Type", result.status >= 400 ? "application/problem+json" : "application/json");
    response.end(JSON.stringify(result.body));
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

test("listAppointments gửi GET /api/v1/appointments với query đúng và trả đúng trang phản hồi", async () => {
  const page = { items: [], page: 1, pageSize: 100, total: 0 };
  reply(200, page);
  const result = await listAppointments({ type: "Spa", status: "Confirmed", page: 1, pageSize: 100 });
  assert.deepEqual(result, page);
  assert.deepEqual(requests, [
    {
      method: "GET",
      pathname: "/api/v1/appointments",
      query: { type: "Spa", status: "Confirmed", page: "1", pageSize: "100" },
      body: null,
    },
  ]);
});

test("listAppointments không gửi tham số khi không truyền", async () => {
  const page = { items: [], page: 1, pageSize: 100, total: 0 };
  reply(200, page);
  const result = await listAppointments({});
  assert.deepEqual(result, page);
  assert.deepEqual(requests, [
    {
      method: "GET",
      pathname: "/api/v1/appointments",
      query: {},
      body: null,
    },
  ]);
});

test("lịch lễ tân tải đủ trang theo ngày và giữ mốc trả phòng đúng nửa đêm", async () => {
  requests.length = 0;
  const spa = (appointmentId, status) => ({ appointmentId, type: "Spa", status, slotStart: "2026-11-25T10:00:00+07:00" });
  const hotel = (appointmentId, plannedCheckOut) => ({
    appointmentId, type: "Hotel", status: "InStay", plannedCheckIn: "2026-11-22T10:00:00+07:00", plannedCheckOut,
  });
  const midnight = hotel("midnight", "2026-11-25T00:00:00+07:00");
  const ongoing = hotel("ongoing", "2026-11-26T10:00:00+07:00");
  nextResponse = (params) => {
    const page = Number(params.get("page"));
    const isPrevious = params.get("date") === "2026-11-24";
    const items = isPrevious ? [midnight, ongoing] : page === 1
      ? [...Array.from({ length: 98 }, (_, i) => spa(`done-${i}`, "Completed")), ongoing, spa("day-1", "Pending")]
      : [spa("day-2", "Confirmed")];
    return { status: 200, body: { items, page, pageSize: 100, total: isPrevious ? 2 : 101 } };
  };

  const result = await loadReceptionAppointments("2026-11-25");
  assert.deepEqual(result.map((item) => item.appointmentId), [
    "midnight", ...Array.from({ length: 98 }, (_, i) => `done-${i}`), "day-1", "day-2",
  ]);
  assert.deepEqual(requests.map(({ query }) => query).sort((a, b) =>
    a.date.localeCompare(b.date) || Number(a.page) - Number(b.page)), [
    { date: "2026-11-24", type: "Hotel", page: "1", pageSize: "100" },
    { date: "2026-11-25", page: "1", pageSize: "100" },
    { date: "2026-11-25", page: "2", pageSize: "100" },
  ]);
});

test("getAppointment('a b/c') gọi GET /api/v1/appointments/a%20b%2Fc và trả chi tiết", async () => {
  const detail = { appointmentId: "a b/c", type: "Spa", customerId: "c1", petId: "p1", status: "Confirmed", sizeGroup: "Small", createdAt: "2026-11-20T00:00:00Z", updatedAt: "2026-11-20T00:00:00Z" };
  reply(200, detail);
  const result = await getAppointment("a b/c");
  assert.deepEqual(result, detail);
  assert.deepEqual(requests, [
    {
      method: "GET",
      pathname: "/api/v1/appointments/a%20b%2Fc",
      query: {},
      body: null,
    },
  ]);
});

test("getAppointment khi server trả 403 với problem+json thì bị từ chối bằng ApiError và isForbiddenError === true", async () => {
  reply(403, { code: "FORBIDDEN", title: "Forbidden" });
  await assert.rejects(
    () => getAppointment("forbidden-id"),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(isForbiddenError(error), true);
      return true;
    },
  );
});

test("getAppointment khi server trả 404 thì ApiError có status === 404", async () => {
  reply(404, { code: "NOT_FOUND", title: "Not Found" });
  await assert.rejects(
    () => getAppointment("missing-id"),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 404);
      return true;
    },
  );
});

test("appointmentKeys: all, list, detail có đúng cấu trúc", () => {
  assert.deepEqual(appointmentKeys.all, ["appointments"]);
  assert.deepEqual(appointmentKeys.list({ status: "Confirmed" }), ["appointments", "list", { status: "Confirmed" }]);
  assert.deepEqual(appointmentKeys.detail("x"), ["appointments", "detail", "x"]);
  assert.deepEqual(appointmentKeys.payments("abc"), ["appointments", "detail", "abc", "payments"]);
});

test("IN_STAY_LIST_PARAMS có đúng tham số lọc lịch Đang lưu trú", () => {
  assert.deepEqual(IN_STAY_LIST_PARAMS, { type: "Hotel", status: "InStay", pageSize: 100 });
});


test("SW-04 lấy năm lịch mới nhất của đúng khách ở nhiều pet, kể cả trang cuối chỉ có một dòng", async () => {
  requests.length = 0;
  const rows = (petId, count, startDay) => Array.from({ length: count }, (_, i) => ({
    appointmentId: `${petId}-${i}`, customerId: "owner", petId,
    createdAt: new Date(Date.UTC(2026, 10, startDay + i)).toISOString(),
  }));
  const byPet = { a: rows("a", 21, 1), b: rows("b", 2, 20) };
  byPet.b.push({ appointmentId: "other", customerId: "another-owner", createdAt: "2026-12-05T00:00:00Z" });
  nextResponse = (params) => {
    const petId = params.get("petId");
    const page = Number(params.get("page"));
    const pageSize = Number(params.get("pageSize"));
    const all = byPet[petId];
    return { status: 200, body: { page, pageSize, total: all.length, items: all.slice((page - 1) * pageSize, page * pageSize) } };
  };
  const recent = await loadRecentAppointments("owner", ["a", "b"]);
  assert.deepEqual(recent.map((item) => item.appointmentId), ["b-1", "a-20", "b-0", "a-19", "a-18"]);
  assert.deepEqual(requests.filter(({ query }) => query.petId === "a").map(({ query }) => query.page), ["1", "5", "4"]);
});
