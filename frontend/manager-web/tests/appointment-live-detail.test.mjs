import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "../components/feedback/toast.tsx";
import { AppointmentsTable } from "../features/appointments/components/appointments-table.tsx";
import { AppointmentProgress } from "../features/appointments/components/appointment-progress.tsx";
import { LiveAppointmentDetail } from "../features/appointments/components/live-appointment-detail.tsx";
import { appointmentsHref, readAppointmentFilters } from "../features/appointments/list.ts";
import { ApiError } from "../lib/api/errors.ts";
import { appointmentKeys } from "../lib/queries/appointments.ts";
import { cageKeys } from "../lib/queries/cages.ts";
import { paymentKeys } from "../lib/queries/payments.ts";
import { petKeys } from "../lib/queries/pets.ts";

const SPA_ID = "5f1c2a9b-7e44-4c0a-9d21-0a1b2c3d4e99";
const HOTEL_ID = "5f1c2a9b-7e44-4c0a-9d21-0a1b2c3d4e88";

const http = (status, code, detail) => new ApiError({ kind: "http", status, code, title: "Lỗi", detail });

function renderDetail(appointmentId, { appointment, pet, error, photos, photosError, payments, listSearch } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
  client.setQueryData(["config"], { settings: { "Booking.HoldMinutes": 15 } });
  if (appointment !== undefined) {
    client.setQueryData(appointmentKeys.detail(appointmentId), appointment);
  }
  if (pet !== undefined && appointment?.petId) {
    client.setQueryData(petKeys.detail(appointment.petId), pet);
  }
  if (photos !== undefined) {
    client.setQueryData(appointmentKeys.photos(appointmentId), photos);
  }
  if (payments !== undefined) client.setQueryData(["payments", "appointment", appointmentId], payments);
  if (error !== undefined) {
    const query = client.getQueryCache().build(client, { queryKey: appointmentKeys.detail(appointmentId) });
    query.setState({ ...query.state, status: "error", fetchStatus: "idle", error, errorUpdatedAt: Date.now() });
  }
  if (photosError !== undefined) {
    const query = client.getQueryCache().build(client, { queryKey: appointmentKeys.photos(appointmentId) });
    query.setState({ ...query.state, status: "error", fetchStatus: "idle", error: photosError, errorUpdatedAt: Date.now() });
  }
  return renderToStaticMarkup(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(ToastProvider, null, React.createElement(LiveAppointmentDetail, { appointmentId, listSearch })),
    ),
  );
}

test("lịch spa thật có tiêu đề, badge trạng thái, dòng mô tả; trạng thái hoàn tất không có nút Đổi lịch/Hủy lịch", () => {
  const appointment = {
    appointmentId: SPA_ID,
    type: "Spa",
    customerId: "cust-01",
    customerName: "Nguyễn Văn A",
    petId: "pet-01",
    petName: "Miu Miu",
    status: "Completed",
    sizeGroup: "Small",
    slotStart: "2026-11-25T09:00:00+07:00",
    slotEnd: "2026-11-25T10:00:00+07:00",
    createdAt: "2026-11-20T10:00:00+07:00",
    updatedAt: "2026-11-20T10:00:00+07:00",
  };
  const pet = {
    petId: "pet-01",
    customerId: "cust-01",
    name: "Miu Miu",
    species: "Cat",
    breed: "Anh lông ngắn",
    temperament: "Calm",
    weightKg: 4,
    sizeGroup: "Small",
    isActive: true,
  };

  const html = renderDetail(SPA_ID, { appointment, pet });
  assert.ok(html.includes("Lịch spa của Miu Miu"));
  assert.ok(html.includes("Hoàn tất"));
  assert.ok(html.includes("LH-5F1C2A9B. Nguyễn Văn A."));
  assert.ok(!html.includes("Đổi lịch") && !html.includes("Hủy lịch"));
  assert.equal((html.match(/<button/g) ?? []).length, 0);
});

test("lịch lưu trú thật có tiêu đề, mô tả có Nhận và Trả", () => {
  const appointment = {
    appointmentId: HOTEL_ID,
    type: "Hotel",
    customerId: "cust-02",
    customerName: "Trần Thị B",
    petId: "pet-02",
    petName: "Lu Lu",
    status: "Confirmed",
    sizeGroup: "Medium",
    plannedCheckIn: "2026-11-26T09:00:00+07:00",
    plannedCheckOut: "2026-11-28T12:00:00+07:00",
    createdAt: "2026-11-20T10:00:00+07:00",
    updatedAt: "2026-11-20T10:00:00+07:00",
  };
  const pet = {
    petId: "pet-02",
    customerId: "cust-02",
    name: "Lu Lu",
    species: "Dog",
    breed: "Poodle",
    temperament: "Normal",
    weightKg: 8,
    sizeGroup: "Medium",
    isActive: true,
  };

  const html = renderDetail(HOTEL_ID, { appointment, pet });
  assert.ok(html.includes("Lịch lưu trú của Lu Lu"));
  assert.ok(html.includes("Đã xác nhận"));
  assert.ok(html.includes("Nhận 26/11/2026 09:00") && html.includes("Trả 28/11/2026 12:00"));
  const completed = renderDetail(HOTEL_ID, {
    appointment: { ...appointment, status: "Completed", cageCode: "QA-05", actualWeightKg: 5,
      actualCheckOut: "2026-11-28T09:12:00+07:00" }, pet,
    payments: [{ paymentId: "p1", kind: "Stay", amount: 120000, status: "Paid", method: "Cash", paidAt: "2026-11-26T09:15:00+07:00" }],
  });
  for (const expected of ["QA-05", "09:12", "5,0 kg", "120.000đ", "Tiền mặt", "09:15", "Tạo lịch"]) assert.ok(completed.includes(expected), expected);
});

test("chưa có dữ liệu: báo đang tải lịch hẹn với role status và aria-busy", () => {
  const html = renderDetail("unknown-loading-id");
  assert.match(html, /role="status"[^>]*aria-busy="true"/);
  assert.ok(html.includes("Đang tải lịch hẹn…"));
});

test("lỗi 403 FORBIDDEN: hiển thị thông báo không có quyền", () => {
  const html = renderDetail("forbidden-id", { error: http(403, "FORBIDDEN", "Không có quyền.") });
  assert.ok(html.includes("Bạn không có quyền xem trang này"));
});

test("lỗi 404: hiển thị không tìm thấy lịch hẹn kèm liên kết về tổng quan", () => {
  const html = renderDetail("notfound-id", { error: http(404, "NOT_FOUND", "Không tìm thấy.") });
  assert.ok(html.includes("Không tìm thấy lịch hẹn"));
  assert.match(html, /<a [^>]*href="\/"[^>]*>Về trang tổng quan<\/a>/);
});

test("lỗi 500: hiển thị thông báo lỗi role alert và nút Thử lại", () => {
  const html = renderDetail("error-id", { error: http(500, "INTERNAL_ERROR", "Lỗi máy chủ.") });
  assert.match(html, /role="alert"/);
  assert.ok(html.includes("Thử lại"));
});

const SAMPLE_SPA_APPOINTMENT = {
  appointmentId: SPA_ID,
  type: "Spa",
  customerId: "cust-01",
  customerName: "Nguyễn Văn A",
  petId: "pet-01",
  petName: "Miu Miu",
  status: "Completed",
  sizeGroup: "Small",
  slotStart: "2026-11-25T09:00:00+07:00",
  slotEnd: "2026-11-25T10:00:00+07:00",
  createdAt: "2026-11-20T10:00:00+07:00",
  updatedAt: "2026-11-20T10:00:00+07:00",
};

test("mở chi tiết từ trang đã lọc rồi quay lại giữ loại, trạng thái, ngày và trang", () => {
  const listSearch = "type=Spa&status=Completed&date=2026-11-25&page=2";
  const client = new QueryClient();
  const table = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(AppointmentsTable, {
    rows: [SAMPLE_SPA_APPOINTMENT], listSearch,
  })));
  const encoded = new URLSearchParams({ list: listSearch }).toString();
  assert.ok(table.includes(`/lich-hen/${SPA_ID}?${encoded}`));
  const detail = renderDetail(SPA_ID, { appointment: SAMPLE_SPA_APPOINTMENT, listSearch });
  assert.match(detail, /href="\/lich-hen\?type=Spa&amp;status=Completed&amp;date=2026-11-25&amp;page=2"[^>]*>Lịch hẹn<\/a>/);
  const hostile = renderDetail(SPA_ID, { appointment: SAMPLE_SPA_APPOINTMENT, listSearch: "https://example.test/?type=Hotel&date=bad" });
  assert.match(hostile, /href="\/lich-hen"[^>]*>Lịch hẹn<\/a>/);
});

test("danh sách MW-03 giữ bộ lọc và trang hợp lệ trên URL", () => {
  const valid = readAppointmentFilters(new URLSearchParams("type=Hotel&status=InStay&date=2028-02-29&page=3"));
  assert.deepEqual(valid, { type: "Hotel", status: "InStay", date: "2028-02-29", page: 3 });
  assert.equal(appointmentsHref({ ...valid, page: 1 }), "/lich-hen?type=Hotel&status=InStay&date=2028-02-29");
  for (const params of ["type=bad&status=unknown&date=2026-02-30&page=2147483647", "date=2101-01-01&page=-9"]) {
    assert.equal(appointmentsHref(readAppointmentFilters(new URLSearchParams(params))), "/lich-hen");
  }
});

test("danh sách MW-03 dùng lịch đang chờ để xử lý và giữ dữ liệu chuồng, thanh toán của lịch đã xác nhận", () => {
  const pending = { ...SAMPLE_SPA_APPOINTMENT, status: "Pending" };
  const hotel = {
    appointmentId: HOTEL_ID, type: "Hotel", status: "Confirmed", cageId: "cage-1", petName: "Lu Lu",
    customerId: "cust-02", petId: "pet-02", customerName: "Trần Thị B", sizeGroup: "Medium",
    plannedCheckIn: "2026-11-26T02:00:00Z", plannedCheckOut: "2026-11-28T05:00:00Z",
    createdAt: "2026-11-25T02:00:00Z", updatedAt: "2026-11-25T02:00:00Z",
  };
  const client = new QueryClient();
  client.setQueryData(cageKeys.list(), { page: 1, pageSize: 100, total: 1, items: [
    { cageId: hotel.cageId, code: "C-24", species: "Dog", sizeGroup: "Medium", isActive: true },
  ] });
  client.setQueryData(paymentKeys.appointment(HOTEL_ID), [
    { paymentId: "payment-1", appointmentId: HOTEL_ID, kind: "Stay", amount: 300000, status: "Unpaid" },
  ]);
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(AppointmentsTable, { rows: [pending, hotel] })));
  assert.ok(html.includes(`/cho-xac-nhan?appointmentId=${SPA_ID}`) && html.includes(">Xử lý</a>"));
  assert.ok(html.includes(`/lich-hen/${HOTEL_ID}`) && html.includes(">Xem</a>"));
  for (const label of ["Nhận 09:00 · 26/11/2026", "Trả 12:00 · 28/11/2026", "C-24", "Tiền lưu trú", "Chưa thanh toán", "Chưa phân công"]) {
    assert.ok(html.includes(label), label);
  }
});

const SAMPLE_SPA_PET = {
  petId: "pet-01",
  customerId: "cust-01",
  name: "Miu Miu",
  species: "Cat",
  breed: "Anh lông ngắn",
  temperament: "Calm",
  weightKg: 4,
  sizeGroup: "Small",
  isActive: true,
};

test("lịch spa hoàn tất có ảnh Trước và Sau: hiện Ảnh minh chứng, Chỉ xem, 2 ảnh và không có nút", () => {
  const photos = [
    { photoId: "p1", kind: "Before", url: "https://example.test/before.jpg", uploadedAt: "2026-11-25T09:10:00+07:00" },
    { photoId: "p2", kind: "After", url: "https://example.test/after.jpg", uploadedAt: "2026-11-25T09:55:00+07:00" },
  ];
  const html = renderDetail(SPA_ID, { appointment: SAMPLE_SPA_APPOINTMENT, pet: SAMPLE_SPA_PET, photos });
  assert.ok(html.includes("Ảnh minh chứng"));
  assert.ok(html.includes("Chỉ xem"));
  assert.equal((html.match(/<img/g) ?? []).length, 2);
  assert.ok(html.includes('alt="Ảnh trước chăm sóc của Miu Miu"'));
  assert.equal((html.match(/<button/g) ?? []).length, 0);
});

test("lịch spa chưa có dữ liệu ảnh: hiển thị Đang tải ảnh minh chứng…", () => {
  const html = renderDetail(SPA_ID, { appointment: SAMPLE_SPA_APPOINTMENT, pet: SAMPLE_SPA_PET });
  assert.ok(html.includes("Đang tải ảnh minh chứng…"));
});

test("lịch spa ảnh bị lỗi 500: hiển thị role alert và nút Thử lại", () => {
  const html = renderDetail(SPA_ID, {
    appointment: SAMPLE_SPA_APPOINTMENT,
    pet: SAMPLE_SPA_PET,
    photosError: http(500, "INTERNAL_ERROR", "Lỗi máy chủ."),
  });
  assert.match(html, /role="alert"/);
  assert.ok(html.includes("Thử lại"));
});

test("lịch lưu trú thật không hiển thị vùng Ảnh minh chứng", () => {
  const appointment = {
    appointmentId: HOTEL_ID,
    type: "Hotel",
    customerId: "cust-02",
    customerName: "Trần Thị B",
    petId: "pet-02",
    petName: "Lu Lu",
    status: "Confirmed",
    sizeGroup: "Medium",
    plannedCheckIn: "2026-11-26T09:00:00+07:00",
    plannedCheckOut: "2026-11-28T12:00:00+07:00",
    createdAt: "2026-11-20T10:00:00+07:00",
    updatedAt: "2026-11-20T10:00:00+07:00",
  };
  const pet = {
    petId: "pet-02",
    customerId: "cust-02",
    name: "Lu Lu",
    species: "Dog",
    breed: "Poodle",
    temperament: "Normal",
    weightKg: 8,
    sizeGroup: "Medium",
    isActive: true,
  };
  const html = renderDetail(HOTEL_ID, { appointment, pet });
  assert.ok(!html.includes("Ảnh minh chứng"));
});

const spaAppointment = (status) => ({ ...SAMPLE_SPA_APPOINTMENT, status, services: [{ serviceId: "s1", isDone: false }] });
const beforePhoto = { photoId: "p1", kind: "Before", url: "https://example.test/before.jpg", uploadedAt: "2026-11-25T09:10:00+07:00" };

test("lịch spa thật đã tiếp nhận có ảnh trước: hiện thẻ Cập nhật trạng thái, nút Bắt đầu thực hiện bật", () => {
  const html = renderDetail(SPA_ID, { appointment: spaAppointment("Received"), pet: SAMPLE_SPA_PET, photos: [beforePhoto] });
  assert.ok(html.includes("Cập nhật trạng thái") && html.includes("Bắt đầu thực hiện"));
  assert.ok(!/<button[^>]*disabled=""/.test(html));
});

test("lịch spa thật đã tiếp nhận chưa có ảnh trước: nút khóa kèm lý do", () => {
  const html = renderDetail(SPA_ID, { appointment: spaAppointment("Received"), pet: SAMPLE_SPA_PET, photos: [] });
  assert.match(html, /<button[^>]*disabled=""[^>]*>[\s\S]*Bắt đầu thực hiện/);
  assert.ok(html.includes("Cần ảnh trước chăm sóc hợp lệ."));
});

test("lịch spa thật chưa có dữ liệu ảnh hoặc ảnh lỗi: chưa hiện thẻ Cập nhật trạng thái", () => {
  const loading = renderDetail(SPA_ID, { appointment: spaAppointment("Received"), pet: SAMPLE_SPA_PET });
  assert.ok(!loading.includes("Cập nhật trạng thái"));
  const failed = renderDetail(SPA_ID, {
    appointment: spaAppointment("Received"),
    pet: SAMPLE_SPA_PET,
    photosError: http(500, "INTERNAL_ERROR", "Lỗi máy chủ."),
  });
  assert.ok(!failed.includes("Cập nhật trạng thái"));
});

test("lịch lưu trú thật hiện đối chiếu cân nặng khi chưa cân", () => {
  const html = renderDetail(HOTEL_ID, {
    appointment: { ...SAMPLE_SPA_APPOINTMENT, appointmentId: HOTEL_ID, type: "Hotel", status: "Confirmed" },
    pet: SAMPLE_SPA_PET,
  });
  assert.ok(html.includes("Cập nhật trạng thái") && html.includes("Đối chiếu cân nặng"));
});

test("Tiếp nhận, thu tiền, trả muộn dùng đúng bước trong lịch lưu trú", () => {
  const visit = { ...SAMPLE_SPA_APPOINTMENT, appointmentId: HOTEL_ID, type: "Hotel", plannedCheckIn: new Date().toISOString(), actualWeightKg: 7 };
  const stay = { paymentId: "p1", appointmentId: HOTEL_ID, kind: "Stay", amount: 150000, status: "Unpaid" };
  const render = (status, payments) => renderDetail(HOTEL_ID, { appointment: { ...visit, status }, payments });
  const unpaid = render("Confirmed", [stay]);
  assert.ok(unpaid.includes("Cần thu tiền lưu trú trước khi tiếp nhận.") && unpaid.includes(">Ghi nhận</button>"));
  const confirmed = render("Confirmed", [{ ...stay, status: "Paid" }]);
  assert.match(confirmed, /<button(?![^>]* disabled="")[^>]*>Tiếp nhận<\/button>/);
  const inStay = render("InStay", [{ ...stay, kind: "LateFee" }]);
  assert.ok(inStay.includes("Ghi nhận khoản phí trả muộn") && inStay.includes("Ghi nhận trả thú cưng"));
  const done = render("Completed", [{ ...stay, status: "Paid" }]);
  assert.ok(!done.includes("Ghi nhận trả thú cưng"));
});

test("Ảnh hợp lệ của thú cưng từ lịch trước do server xác nhận cho phép bắt đầu", () => {
  const html = renderDetail(SPA_ID, { appointment: { ...spaAppointment("Received"), hasValidBeforePhoto: true }, photos: [] });
  assert.match(html, /<button(?![^>]* disabled="")[^>]*>Bắt đầu thực hiện<\/button>/);
  const expired = renderDetail(SPA_ID, { appointment: { ...spaAppointment("Received"), hasValidBeforePhoto: false },
    photos: [{ photoId:"old", kind:"Before", uploadedAt:"2020-01-01T00:00:00Z", url:"/old.jpg" }] });
  assert.ok(expired.includes("Cần ảnh trước chăm sóc hợp lệ."));
});

test("Tiếp nhận giới hạn -60 phút và hạn giữ chỗ; đối chiếu cân lưu trú trước giờ vẫn mở", async () => {
  const { checkInHold } = await import("../features/appointments/check-in-window.ts");
  const start = Date.parse("2026-12-09T09:00:00+07:00");
  for (const appointment of [{ type: "Spa", slotStart: new Date(start).toISOString() }, { type: "Hotel", plannedCheckIn: new Date(start).toISOString() }]) {
    assert.match(checkInHold(appointment, start - 3600001, 20), /08:00/);
    assert.equal(checkInHold(appointment, start - 3600000, 20), null);
    assert.equal(checkInHold(appointment, start + 1200000, 20), null);
    assert.match(checkInHold(appointment, start + 1200001, 20), /quá thời gian/);
    assert.match(checkInHold(appointment, start, undefined), /Cần tải/);
  }
  const ahead = { ...SAMPLE_SPA_APPOINTMENT, type:"Hotel", appointmentId:HOTEL_ID, status:"Confirmed", plannedCheckIn:"2090-01-01T09:00:00+07:00" };
  const first = renderDetail(HOTEL_ID, { appointment:ahead });
  assert.ok(first.includes("Đối chiếu cân nặng") && !first.includes("Có thể tiếp nhận từ"));
});

test("Vòng đời tách đúng các bước spa, lưu trú và lịch đã hủy", () => {
  for (const [type, status, count, label] of [
    ["Spa", "Received", 5, "Đã tiếp nhận"],
    ["Spa", "InProgress", 5, "Đang thực hiện"],
    ["Hotel", "InStay", 4, "Đang lưu trú"],
    ["Hotel", "Completed", 4, "Hoàn tất"],
    ["Spa", "Cancelled", 2, "Đã hủy"],
  ]) {
    const appointment = { type, status, createdAt: "2026-12-24T09:00:00+07:00" };
    const html = renderToStaticMarkup(React.createElement(AppointmentProgress, { appointment }));
    assert.equal(html.match(/<li\b/g)?.length, count);
    assert.equal(html.match(/aria-current="step"/g)?.length, 1);
    assert.ok(html.split('aria-current="step"')[1].split("</li>")[0].includes(label));
    if (status === "Cancelled") assert.ok(!html.includes("Hoàn tất") && html.includes("bg-danger"));
  }
});

test("Hàng đợi giới hạn tải đồng thời, bỏ qua trang đã hủy và trả lượt khi lỗi", async () => {
  const { createRowQueue } = await import("../features/appointments/table-queries.ts");
  const run = createRowQueue(2);
  const controller = new AbortController();
  const cancelled = new AbortController();
  let active = 0, peak = 0;
  const tasks = Array.from({ length: 8 }, (_, i) => run(i === 3 ? cancelled.signal : controller.signal, async () => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    if (i === 1) throw Error("500");
    return i;
  }));
  cancelled.abort();
  const results = await Promise.allSettled(tasks);
  assert.equal(peak, 2);
  assert.equal(results[1].reason.message, "500");
  assert.equal(results[3].reason.name, "AbortError");
  assert.equal(results[7].value, 7);
});
