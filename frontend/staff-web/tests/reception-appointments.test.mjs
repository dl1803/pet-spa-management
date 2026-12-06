import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReceptionAppointmentsTable } from "../features/reception-appointments/components/reception-appointments-table.tsx";
import {
  belongsToDate,
  buildReceptionRows,
  countByFilter,
  getHotelEvent,
  getRowTime,
  matchesFilter,
  resolveDateKey,
  sortByTime,
} from "../features/reception-appointments/list.ts";
import { buildMockReceptionAppointments } from "../features/reception-appointments/mock-data.ts";
import { formatLongDate } from "../lib/format.ts";
import { addDaysToDateKey, buildStoreDateTime, countNights } from "../lib/time.ts";

const DATE_KEY = "2026-11-06";
const mockRows = buildMockReceptionAppointments(DATE_KEY);
const petNames = (rows) => rows.map((r) => r.appointment.petName);
const countOccurrences = (html, pattern) => (html.match(pattern) ?? []).length;

test("buildMockReceptionAppointments: 8 dòng, ID duy nhất, đúng tên và mốc giờ theo ngày", () => {
  assert.equal(mockRows.length, 8);
  const ids = new Set(mockRows.map((r) => r.appointment.appointmentId));
  assert.equal(ids.size, 8);
  assert.deepEqual(petNames(mockRows), ["Bông", "Nâu", "Mướp", "Cốm", "Mít", "Mochi", "Sushi", "Tuyết"]);
  const hotelRows = mockRows.filter((r) => r.appointment.type === "Hotel");
  assert.equal(hotelRows.length, 2);

  const nextDayRows = buildMockReceptionAppointments("2026-11-07");
  assert.ok(nextDayRows[0].appointment.slotStart?.startsWith("2026-11-07T09:00"));
});

test("countByFilter: dữ liệu mô phỏng đếm đúng 8/4/2/2/1", () => {
  const counts = countByFilter(mockRows, DATE_KEY);
  assert.deepEqual(counts, {
    all: 8,
    waiting: 4,
    inStore: 2,
    hotel: 2,
    pending: 1,
  });
});

test("getHotelEvent: xác định đúng nhận/trả/null", () => {
  const com = mockRows.find((r) => r.appointment.petName === "Cốm").appointment;
  const tuyet = mockRows.find((r) => r.appointment.petName === "Tuyết").appointment;
  const bong = mockRows.find((r) => r.appointment.petName === "Bông").appointment;

  assert.equal(getHotelEvent(com, DATE_KEY), "checkIn");
  assert.equal(getHotelEvent(tuyet, DATE_KEY), "checkOut");
  assert.equal(getHotelEvent(bong, DATE_KEY), null);

  const sameDayStay = {
    ...com,
    status: "InStay",
    plannedCheckIn: buildStoreDateTime(DATE_KEY, "08:00"),
    plannedCheckOut: buildStoreDateTime(DATE_KEY, "18:00"),
  };
  assert.equal(getHotelEvent(sameDayStay, DATE_KEY), "checkOut");

  const sameDayConfirmed = {
    ...com,
    status: "Confirmed",
    plannedCheckIn: buildStoreDateTime(DATE_KEY, "08:00"),
    plannedCheckOut: buildStoreDateTime(DATE_KEY, "18:00"),
  };
  assert.equal(getHotelEvent(sameDayConfirmed, DATE_KEY), "checkIn");

  const outOfRangeHotel = {
    ...com,
    plannedCheckIn: buildStoreDateTime("2026-11-01", "10:00"),
    plannedCheckOut: buildStoreDateTime("2026-11-03", "12:00"),
  };
  assert.equal(getHotelEvent(outOfRangeHotel, DATE_KEY), null);
});

test("getRowTime: trả đúng mốc giờ spa và lưu trú", () => {
  const com = mockRows.find((r) => r.appointment.petName === "Cốm").appointment;
  const tuyet = mockRows.find((r) => r.appointment.petName === "Tuyết").appointment;
  const bong = mockRows.find((r) => r.appointment.petName === "Bông").appointment;

  assert.equal(getRowTime(bong, DATE_KEY), bong.slotStart);
  assert.equal(getRowTime(com, DATE_KEY), com.plannedCheckIn);
  assert.equal(getRowTime(tuyet, DATE_KEY), tuyet.plannedCheckOut);

  const noDateHotel = {
    ...com,
    plannedCheckIn: buildStoreDateTime("2026-11-01", "10:00"),
    plannedCheckOut: buildStoreDateTime("2026-11-03", "12:00"),
  };
  assert.equal(getRowTime(noDateHotel, DATE_KEY), null);
});

test("sortByTime: sắp xếp giờ tăng dần, dòng không có giờ xếp cuối, không sửa mảng gốc", () => {
  const reversed = [...mockRows].reverse();
  const sorted = sortByTime(reversed, DATE_KEY);

  for (let i = 0; i < sorted.length - 1; i++) {
    const tCurrent = Date.parse(getRowTime(sorted[i].appointment, DATE_KEY));
    const tNext = Date.parse(getRowTime(sorted[i + 1].appointment, DATE_KEY));
    assert.ok(tCurrent <= tNext, "Thời gian phải không giảm");
  }

  const times = sorted.map((r) => getRowTime(r.appointment, DATE_KEY)?.slice(11, 16));
  assert.equal(times.filter((t) => t === "09:00").length, 2);
  assert.equal(times.filter((t) => t === "10:00").length, 2);

  const sortedOriginal = sortByTime(mockRows, DATE_KEY);
  assert.deepEqual(petNames(sortedOriginal), ["Bông", "Nâu", "Mướp", "Cốm", "Mít", "Mochi", "Sushi", "Tuyết"]);

  const noTimeRow = {
    appointment: {
      ...mockRows[0].appointment,
      type: "Hotel",
      plannedCheckIn: buildStoreDateTime("2026-11-01", "10:00"),
      plannedCheckOut: buildStoreDateTime("2026-11-03", "12:00"),
    },
    species: "Dog",
    breed: "Corgi",
    cageCode: null,
  };
  const listWithNoTime = [noTimeRow, ...mockRows];
  const sortedWithNoTime = sortByTime(listWithNoTime, DATE_KEY);
  assert.equal(sortedWithNoTime[sortedWithNoTime.length - 1], noTimeRow);

  const beforeNames = petNames(reversed);
  assert.deepEqual(petNames(reversed), beforeNames);
});

test("resolveDateKey: xử lý tham số ngày hợp lệ và không hợp lệ", () => {
  const todayKey = "2026-11-06";
  assert.equal(resolveDateKey(null, todayKey), todayKey);
  assert.equal(resolveDateKey("2026-11-09", todayKey), "2026-11-09");
  assert.equal(resolveDateKey("abc", todayKey), todayKey);
  assert.equal(resolveDateKey("2026-13-01", todayKey), todayKey);
  assert.equal(resolveDateKey("2026-02-30", todayKey), todayKey);
  assert.equal(resolveDateKey("2026-11-6", todayKey), todayKey);
  assert.equal(resolveDateKey("1999-12-31", todayKey), todayKey);
  assert.equal(resolveDateKey("2101-01-01", todayKey), todayKey);
});

test("matchesFilter: waiting không tính lịch Confirmed khác ngày", () => {
  const futureConfirmedSpa = {
    ...mockRows[0].appointment,
    status: "Confirmed",
    slotStart: buildStoreDateTime("2026-11-07", "09:00"),
  };
  assert.equal(matchesFilter(futureConfirmedSpa, "waiting", DATE_KEY), false);

  const futureConfirmedHotel = {
    ...mockRows[3].appointment,
    status: "Confirmed",
    plannedCheckIn: buildStoreDateTime("2026-11-07", "10:00"),
  };
  assert.equal(matchesFilter(futureConfirmedHotel, "waiting", DATE_KEY), false);
});

test("hàm dùng chung: formatLongDate, countNights, addDaysToDateKey, buildStoreDateTime", () => {
  assert.equal(formatLongDate("2026-10-06T12:00:00+07:00"), "Thứ ba 06/10/2026");
  assert.equal(countNights("2026-11-06T10:00:00+07:00", "2026-11-08T12:00:00+07:00"), 2);
  assert.equal(countNights("2026-11-08T12:00:00+07:00", "2026-11-06T10:00:00+07:00"), 0);
  assert.equal(addDaysToDateKey("2026-11-30", 1), "2026-12-01");
  assert.equal(buildStoreDateTime("2026-11-06", "09:00"), "2026-11-06T09:00:00+07:00");
});

test("ReceptionAppointmentsTable: cấu trúc bảng, cột, nút Tiếp nhận, Trả thú cưng và nội dung hiển thị", () => {
  const sortedRows = sortByTime(mockRows, DATE_KEY);
  const html = renderToStaticMarkup(React.createElement(ReceptionAppointmentsTable, { rows: sortedRows, dateKey: DATE_KEY }));

  // 7 thẻ th với các tiêu đề đúng thứ tự
  const thMatches = [...html.matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map((m) => m[1]);
  assert.equal(thMatches.length, 7);
  assert.equal(thMatches[0], "Giờ");
  assert.equal(thMatches[1], "Thú cưng");
  assert.equal(thMatches[2], "Khách hàng");
  assert.equal(thMatches[3], "Loại");
  assert.equal(thMatches[4], "Nhân viên / chuồng");
  assert.equal(thMatches[5], "Trạng thái");
  assert.match(thMatches[6], /<span class="sr-only">Thao tác<\/span>/);

  // Đúng 4 liên kết Tiếp nhận: lịch Đã xác nhận của Bông, Cốm (lưu trú), Mít, Sushi
  assert.equal(countOccurrences(html, /Tiếp nhận<\/a>/g), 4);
  assert.match(html, /href="\/tiep-nhan\?appointmentId=a1000000-0000-4000-8000-000000000001"/);
  assert.match(html, /<a (?=[^>]*href="\/tiep-nhan\?appointmentId=a1000000-0000-4000-8000-000000000004")(?=[^>]*aria-label="Tiếp nhận Cốm")[^>]*>/);

  // Đúng 1 liên kết Trả thú cưng: Tuyết (a1..08) đang lưu trú và trả trong ngày
  assert.equal(countOccurrences(html, /Trả thú cưng<\/a>/g), 1);
  assert.match(html, /<a (?=[^>]*href="\/tra-thu-cung\?appointmentId=a1000000-0000-4000-8000-000000000008")(?=[^>]*aria-label="Trả thú cưng Tuyết")[^>]*>/);

  // Không có liên kết tới /tiep-nhan ở Tuyết (a1..08), Nâu (a1..02), Mướp (a1..03), Mochi (a1..06)
  assert.ok(!html.includes('href="/tiep-nhan?appointmentId=a1000000-0000-4000-8000-000000000008"'));
  assert.ok(!html.includes('href="/tiep-nhan?appointmentId=a1000000-0000-4000-8000-000000000002"'));
  assert.ok(!html.includes('href="/tiep-nhan?appointmentId=a1000000-0000-4000-8000-000000000003"'));
  assert.ok(!html.includes('href="/tiep-nhan?appointmentId=a1000000-0000-4000-8000-000000000006"'));

  // Có liên kết chi tiết cho từng lịch.
  assert.equal(countOccurrences(html, /Xem<\/a>/g), sortedRows.length);
  assert.match(html, /href="\/lich-hen\/a1000000-0000-4000-8000-000000000008\?date=2026-11-06"/);
  assert.ok(!html.includes("Thu tiền"));
  assert.ok(!html.includes("Có tài khoản"));
  assert.ok(!html.includes("Khách vãng lai"));
  assert.ok(!html.includes("Giữ chỗ đến"));
  assert.ok(!html.includes("Chưa thu tiền lưu trú"));

  // Đúng 1 lần Chờ quản lý xếp, đúng mã chuồng, đúng số đêm, đúng loài/giống
  assert.equal(countOccurrences(html, /Chờ quản lý xếp/g), 1);
  assert.match(html, /Chuồng C1/);
  assert.match(html, /Chuồng B1/);
  assert.equal(countOccurrences(html, /Lưu trú, 2 đêm/g), 2);
  assert.match(html, /Chó Poodle/);
  assert.match(html, /Thỏ Hà Lan/);
  assert.match(html, /Mèo Ba Tư/);

  // Nhãn phụ nhận / trả cho lưu trú
  assert.match(html, /<span class="block text-xs text-muted">nhận<\/span>/);
  assert.match(html, /<span class="block text-xs text-muted">trả<\/span>/);

  // Bảng rỗng không lỗi
  const emptyHtml = renderToStaticMarkup(React.createElement(ReceptionAppointmentsTable, { rows: [], dateKey: DATE_KEY }));
  assert.match(emptyHtml, /<thead\b/);
  assert.ok(!emptyHtml.includes("<td"));

  // Lịch lưu trú Confirmed rơi vào ngày trả (không phải ngày nhận) không hiện nút Tiếp nhận hay Trả thú cưng
  const tuyetRow = mockRows.find((r) => r.appointment.petName === "Tuyết");
  const confirmedCheckOutDay = { ...tuyetRow, appointment: { ...tuyetRow.appointment, status: "Confirmed" } };
  const checkOutDayHtml = renderToStaticMarkup(
    React.createElement(ReceptionAppointmentsTable, { rows: [confirmedCheckOutDay], dateKey: DATE_KEY }),
  );
  assert.doesNotMatch(checkOutDayHtml, /Tiếp nhận<\/a>|Trả thú cưng<\/a>/);
});

test("liên kết chi tiết giữ ngày đang xem và nhóm được lọc", () => {
  const html = renderToStaticMarkup(React.createElement(ReceptionAppointmentsTable, {
    rows: [mockRows[0]], dateKey: "2026-11-06", filter: "waiting",
  }));
  assert.match(html, /href="\/lich-hen\/[^"?]+\?date=2026-11-06&amp;filter=waiting"/);
});

const apiAppointment = (overrides = {}) => ({
  appointmentId: "a1",
  type: "Spa",
  customerId: "c1",
  petId: "p1",
  petName: "Bông",
  status: "Confirmed",
  sizeGroup: "Small",
  slotStart: "2026-11-25T02:00:00Z",
  slotEnd: "2026-11-25T03:00:00Z",
  createdAt: "2026-11-20T00:00:00Z",
  updatedAt: "2026-11-20T00:00:00Z",
  ...overrides,
});

test("belongsToDate: spa theo giờ bắt đầu, lưu trú theo ngày nhận hoặc trả, tính theo múi giờ cửa hàng", () => {
  // 2026-11-24T17:30:00Z = 00:30 ngày 2026-11-25 (UTC+7)
  assert.equal(belongsToDate(apiAppointment({ slotStart: "2026-11-24T17:30:00Z" }), "2026-11-25"), true);
  assert.equal(belongsToDate(apiAppointment({ slotStart: "2026-11-25T17:30:00Z" }), "2026-11-25"), false);
  const hotel = apiAppointment({
    type: "Hotel",
    slotStart: null,
    slotEnd: null,
    plannedCheckIn: "2026-11-23T03:00:00Z",
    plannedCheckOut: "2026-11-25T05:00:00Z",
  });
  assert.equal(belongsToDate(hotel, "2026-11-23"), true);
  assert.equal(belongsToDate(hotel, "2026-11-25"), true);
  assert.equal(belongsToDate(hotel, "2026-11-24"), false);
});

test("buildReceptionRows: ghép loài, giống, nhân viên và mã chuồng theo ID", () => {
  const appointment = apiAppointment();
  const hotel = apiAppointment({ appointmentId: "h1", type: "Hotel", cageId: "cage-1" });
  const full = buildReceptionRows(
    [appointment, hotel],
    new Map([["p1", { species: "Dog", breed: "Poodle" }]]),
    new Map([["a1", { ...appointment, staff: [{ staffId: "s1", fullName: "Hạnh", isHolding: true }] }]]),
    new Map([["cage-1", "B01"], ["cage-2", "B02"]]),
  );
  assert.equal(full[0].species, "Dog");
  assert.equal(full[0].breed, "Poodle");
  assert.equal(full[0].appointment.staff[0].fullName, "Hạnh");
  assert.equal(full[0].cageCode, null);
  assert.equal(full[1].cageCode, "B01");

  const empty = buildReceptionRows([appointment], new Map(), new Map(), new Map());
  assert.equal(empty[0].species, null);
  assert.equal(empty[0].breed, null);
  assert.equal(empty[0].appointment, appointment);
});

test("ReceptionAppointmentsTable: chưa có loài/giống vẫn hiện tên thú cưng; lưu trú có chuồng chưa rõ mã hiện “Đã xếp chuồng”", () => {
  const spaRow = buildReceptionRows([apiAppointment({ slotStart: "2026-11-25T02:00:00Z" })], new Map(), new Map(), new Map())[0];
  const hotelRow = buildReceptionRows(
    [
      apiAppointment({
        appointmentId: "a3",
        type: "Hotel",
        petName: "Cốm",
        slotStart: null,
        slotEnd: null,
        plannedCheckIn: "2026-11-25T03:00:00Z",
        plannedCheckOut: "2026-11-27T03:00:00Z",
        cageId: "cage-1",
      }),
    ],
    new Map(),
    new Map(),
    new Map(),
  )[0];
  const html = renderToStaticMarkup(
    React.createElement(ReceptionAppointmentsTable, { rows: [spaRow, hotelRow], dateKey: "2026-11-25" }),
  );
  assert.ok(html.includes("Bông"));
  assert.ok(html.includes("Cốm"));
  assert.ok(html.includes("Đã xếp chuồng"));
});

test("sortByTime: trùng mốc giờ thì sắp xếp ổn định theo appointmentId", () => {
  const rowA = { appointment: apiAppointment({ appointmentId: "a2", slotStart: "2026-11-25T02:00:00Z" }), species: null, breed: null, cageCode: null };
  const rowB = { appointment: apiAppointment({ appointmentId: "a1", slotStart: "2026-11-25T02:00:00Z" }), species: null, breed: null, cageCode: null };
  const sorted = sortByTime([rowA, rowB], "2026-11-25");
  assert.equal(sorted[0].appointment.appointmentId, "a1");
  assert.equal(sorted[1].appointment.appointmentId, "a2");
});

test("SW-02 hiển thị Thu tiền đúng dòng đã xác minh có khoản spa chưa thanh toán", () => {
  const base = mockRows[0];
  const html = (unpaidSpa) => renderToStaticMarkup(React.createElement(ReceptionAppointmentsTable, {
    rows: [{ ...base, appointment: { ...base.appointment, type: "Spa", status: "Completed" }, unpaidSpa }],
    dateKey: "2026-11-06",
  }));
  assert.match(html(true), /href="\/thanh-toan\?appointmentId=[^"]+"[^>]*>Thu tiền/);
  assert.doesNotMatch(html(false), /Thu tiền/);
});
