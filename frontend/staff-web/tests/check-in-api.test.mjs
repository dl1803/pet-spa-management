import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { apiClient } from "../lib/api/client.ts";
import { ApiError } from "../lib/api/errors.ts";
import { confirmHotelHandoff, HotelHandoffBlocked } from "../features/reception-check-in/hotel-handoff.ts";
import {
  checkInAppointment,
  checkInHotelAppointment,
  respondCostConfirmation,
  weightCheckAppointment,
} from "../lib/api/endpoints/appointments.ts";

const APPOINTMENT_ID = "1031a003-0000-4000-8000-000000000003";
const NEEDS_CONFIRMATION = {
  result: "NEEDS_CONFIRMATION",
  newSizeGroup: "Medium",
  oldAmount: 150000,
  newAmount: 200000,
  expiresAt: "2026-11-28T03:30:00Z",
};

const requests = [];
let nextResponse = { status: 200, body: null };
let routeResponse;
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
      contentType: request.headers["content-type"] ?? null,
      body: Buffer.concat(chunks),
    });
    const result = routeResponse ? routeResponse(url, request.method) : nextResponse;
    response.statusCode = result.status;
    if (result.body === null) {
      response.end();
      return;
    }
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

function reply(status, body = null) {
  requests.length = 0;
  nextResponse = { status, body };
}

const jsonBody = (request) => JSON.parse(request.body.toString("utf8"));

test("Bàn giao đọc lại lịch, hồ sơ, thanh toán và mọi trang chuồng trước khi POST", async (t) => {
  const appointment = { appointmentId: APPOINTMENT_ID, type: "Hotel", status: "Confirmed", plannedCheckIn: new Date().toISOString(), petId: "pet", cageId: "assigned", sizeGroup: "Large", actualWeightKg: 26 };
  const pet = { petId: "pet", name: "Rin", species: "Dog" };
  const cage = { cageId: "assigned", code: "L2", species: "Dog", sizeGroup: "Large", isActive: true };
  const payment = { kind: "Stay", status: "Paid" };
  const shown = { appointment, pet, cage, stay: { payment, rate: null } };
  let latestAppointment = appointment;
  let latestCage = cage;
  let latestPayment = payment;
  let cageLookupStatus = 200;
  const pages = [];
  routeResponse = (url, method) => {
    if (url.pathname.endsWith("/check-in") && method === "POST") return { status: 200, body: { status: "InStay" } };
    if (url.pathname.endsWith("/payments")) return { status: 200, body: [latestPayment] };
    if (url.pathname.endsWith("/pets/pet")) return { status: 200, body: pet };
    if (url.pathname.endsWith("/cages")) {
      const page = Number(url.searchParams.get("page"));
      pages.push(page);
      return { status: cageLookupStatus, body: { page, pageSize: 100, total: 101, items: page === 1 ? [{ ...cage, cageId: "other" }] : [latestCage] } };
    }
    return { status: 200, body: latestAppointment };
  };
  t.after(() => { routeResponse = undefined; });
  const posts = () => requests.filter((request) => request.method === "POST").length;
  requests.length = 0;
  latestCage = { ...cage, sizeGroup: "Medium" };
  await assert.rejects(() => confirmHotelHandoff(shown), (err) => err instanceof HotelHandoffBlocked && /nhóm Vừa.*nhóm Lớn/.test(err.message));
  latestCage = cage;
  latestAppointment = { ...appointment, cageId: "replacement" };
  await assert.rejects(() => confirmHotelHandoff(shown), HotelHandoffBlocked);
  latestAppointment = { ...appointment, plannedCheckIn: new Date(Date.now() + 90 * 60_000).toISOString() };
  await assert.rejects(() => confirmHotelHandoff(shown), (err) => err instanceof HotelHandoffBlocked && /Có thể tiếp nhận từ/.test(err.message));
  latestAppointment = appointment;
  latestPayment = { ...payment, status: "Unpaid" };
  await assert.rejects(() => confirmHotelHandoff(shown), HotelHandoffBlocked);
  latestPayment = payment;
  cageLookupStatus = 503;
  await assert.rejects(() => confirmHotelHandoff(shown), ApiError);
  assert.equal(posts(), 0);
  cageLookupStatus = 200;
  pages.length = 0;
  assert.deepEqual(await confirmHotelHandoff(shown), { status: "InStay" });
  assert.deepEqual(pages, [1, 2]);
  assert.equal(posts(), 1);
});

test("checkInAppointment gửi POST /check-in với { actualWeightKg } và trả kết quả đối chiếu", async () => {
  const body = { status: "Received", weightCheck: NEEDS_CONFIRMATION };
  reply(200, body);
  const result = await checkInAppointment({ appointmentId: APPOINTMENT_ID, request: { actualWeightKg: 11.2 } });
  assert.deepEqual(result, body);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "POST");
  assert.equal(requests[0].pathname, `/api/v1/appointments/${APPOINTMENT_ID}/check-in`);
  assert.match(requests[0].contentType, /^application\/json/);
  assert.deepEqual(jsonBody(requests[0]), { actualWeightKg: 11.2 });
});

test("checkInHotelAppointment gửi POST /check-in không body và trả { status: 'InStay' }", async () => {
  const body = { status: "InStay" };
  reply(200, body);
  const result = await checkInHotelAppointment(APPOINTMENT_ID);
  assert.deepEqual(result, body);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "POST");
  assert.equal(requests[0].pathname, `/api/v1/appointments/${APPOINTMENT_ID}/check-in`);
  assert.equal(requests[0].body.length, 0);
});

test("checkInHotelAppointment khi server trả 409 PAYMENT_NOT_DUE ném ApiError", async () => {
  reply(409, { status: 409, code: "PAYMENT_NOT_DUE", title: "Chưa thanh toán", detail: "Chưa thu tiền lưu trú." });
  await assert.rejects(
    () => checkInHotelAppointment(APPOINTMENT_ID),
    (error) => error instanceof ApiError && error.status === 409 && error.code === "PAYMENT_NOT_DUE",
  );
});

test("weightCheckAppointment gửi POST /weight-check với { actualWeightKg } và trả weightCheck", async () => {
  const body = { weightCheck: { result: "PRICE_DECREASED", newSizeGroup: "Small", oldAmount: 200000, newAmount: 150000 } };
  reply(200, body);
  const result = await weightCheckAppointment({ appointmentId: APPOINTMENT_ID, request: { actualWeightKg: 8 } });
  assert.deepEqual(result, body);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "POST");
  assert.equal(requests[0].pathname, `/api/v1/appointments/${APPOINTMENT_ID}/weight-check`);
  assert.deepEqual(jsonBody(requests[0]), { actualWeightKg: 8 });
});

test("respondCostConfirmation gửi POST /cost-confirmation/respond chỉ với { accept }", async () => {
  for (const accept of [true, false]) {
    reply(200, { status: accept ? "Received" : "Cancelled" });
    const result = await respondCostConfirmation({ appointmentId: APPOINTMENT_ID, request: { accept } });
    assert.deepEqual(result, { status: accept ? "Received" : "Cancelled" });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, "POST");
    assert.equal(requests[0].pathname, `/api/v1/appointments/${APPOINTMENT_ID}/cost-confirmation/respond`);
    assert.deepEqual(jsonBody(requests[0]), { accept });
  }
});

test("mã lịch được mã hóa trong đường dẫn", async () => {
  reply(200, { weightCheck: { result: "OK" } });
  await weightCheckAppointment({ appointmentId: "a/b c", request: { actualWeightKg: 9 } });
  assert.equal(requests[0].pathname, "/api/v1/appointments/a%2Fb%20c/weight-check");
});

test("lỗi 409 và 404 của ba hàm trả ApiError mang đúng mã nghiệp vụ", async () => {
  const cases = [
    { call: () => checkInAppointment({ appointmentId: APPOINTMENT_ID, request: { actualWeightKg: 9 } }), status: 409, code: "INVALID_TRANSITION" },
    { call: () => checkInAppointment({ appointmentId: APPOINTMENT_ID, request: { actualWeightKg: 9 } }), status: 409, code: "COST_CONFIRMATION_PENDING" },
    { call: () => weightCheckAppointment({ appointmentId: APPOINTMENT_ID, request: { actualWeightKg: 9 } }), status: 409, code: "COST_CONFIRMATION_PENDING" },
    { call: () => respondCostConfirmation({ appointmentId: APPOINTMENT_ID, request: { accept: true } }), status: 404, code: "NOT_FOUND" },
    { call: () => respondCostConfirmation({ appointmentId: APPOINTMENT_ID, request: { accept: true } }), status: 409, code: "COST_CONFIRMATION_EXPIRED" },
  ];
  for (const { call, status, code } of cases) {
    reply(status, { status, code, title: "Lỗi", detail: "Chi tiết" });
    await assert.rejects(call, (error) => error instanceof ApiError && error.status === status && error.code === code);
  }
});

test("lỗi 400 của /check-in trả ApiError VALIDATION_ERROR kèm câu chi tiết của backend", async () => {
  reply(400, { status: 400, code: "VALIDATION_ERROR", title: "Dữ liệu không hợp lệ", detail: "Cân nặng thực tế phải nhỏ hơn 1000 kg." });
  await assert.rejects(
    () => checkInAppointment({ appointmentId: APPOINTMENT_ID, request: { actualWeightKg: 1000 } }),
    (error) => error instanceof ApiError && error.status === 400 && error.detail === "Cân nặng thực tế phải nhỏ hơn 1000 kg.",
  );
});
