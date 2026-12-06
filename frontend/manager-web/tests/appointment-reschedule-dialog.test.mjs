import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "../components/feedback/toast.tsx";
import { ConfirmDialog } from "../components/ui/confirm-dialog.tsx";
import { LiveAppointmentHeader } from "../features/appointments/components/live-appointment-header.tsx";
import { RescheduleHotelDialog } from "../features/appointments/components/reschedule-hotel-dialog.tsx";
import { RescheduleSpaDialog } from "../features/appointments/components/reschedule-spa-dialog.tsx";
import { cageKeys } from "../lib/queries/cages.ts";
import { petKeys } from "../lib/queries/pets.ts";
import { staffKeys } from "../lib/queries/staff.ts";
import { SYSTEM_CONFIG_KEY } from "../lib/queries/system-config.ts";

const SPA_ID = "5f1c2a9b-7e44-4c0a-9d21-0a1b2c3d4e01";
const HOTEL_ID = "5f1c2a9b-7e44-4c0a-9d21-0a1b2c3d4e02";

const mockStaffPage = {
  page: 1,
  pageSize: 100,
  total: 3,
  items: [
    { staffId: "st1", fullName: "Lê Minh Tâm", staffRole: "SpaStaff", isActive: true, userName: "0900000001" },
    { staffId: "st2", fullName: "Nguyễn Văn Lễ Tân", staffRole: "Receptionist", isActive: true, userName: "0900000002" },
    { staffId: "st3", fullName: "Trần Thị Cũ", staffRole: "SpaStaff", isActive: false, userName: "0900000003" },
  ],
};

function renderWithClient(element, { staffData, cagesData, petData, slotTimes } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
  if (slotTimes) client.setQueryData(SYSTEM_CONFIG_KEY, { settings: { "Booking.SlotTimes": slotTimes } });
  if (staffData !== undefined) {
    client.setQueryData(staffKeys.list({ page: 1, pageSize: 100 }), staffData);
  }
  if (cagesData !== undefined) {
    client.setQueryData(cageKeys.completeList(), cagesData.items);
  }
  if (petData !== undefined) {
    client.setQueryData(petKeys.detail(petData.petId), petData);
  }
  return renderToStaticMarkup(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(ToastProvider, null, element),
    ),
  );
}

test("RescheduleSpaDialog: lịch Pending không có nhóm nhân viên", () => {
  const appointment = {
    appointmentId: SPA_ID,
    type: "Spa",
    customerId: "c1",
    petId: "p1",
    status: "Pending",
    sizeGroup: "Small",
    slotStart: "2026-11-25T09:00:00+07:00",
    services: [{ serviceId: "s1", isDone: false }],
    createdAt: "",
    updatedAt: "",
  };

  const html = renderWithClient(
    React.createElement(RescheduleSpaDialog, {
      appointment,
      onClose() {},
      fallbackFocusRef: { current: null },
    }),
    { staffData: mockStaffPage },
  );

  assert.ok(html.includes("Đổi lịch spa LH-5F1C2A9B"));
  assert.ok(html.includes("Ngày") && html.includes("Mốc giờ"));
  assert.ok(!html.includes("Nhân viên spa phụ trách"));
  assert.ok(!html.includes("Lê Minh Tâm"));
  assert.match(html, /Đang tải mốc giờ đặt lịch/);

  const configuredHtml = renderWithClient(
    React.createElement(RescheduleSpaDialog, { appointment, onClose() {}, fallbackFocusRef: { current: null } }),
    { slotTimes: ["14:30", "15:00"] },
  );
  assert.match(configuredHtml, /<option value="14:30">14:30<\/option>/);
  assert.doesNotMatch(configuredHtml, /<option value="16:00"/);
  assert.match(configuredHtml, /09:00 \(không còn trong cấu hình\)/);
  assert.match(configuredHtml, /<button[^>]*disabled=""[^>]*>Lưu thay đổi<\/button>/);
});

test("RescheduleSpaDialog: lịch Confirmed có nhóm nhân viên, loại bỏ Lễ tân và người không active", () => {
  const appointment = {
    appointmentId: SPA_ID,
    type: "Spa",
    customerId: "c1",
    petId: "p1",
    status: "Confirmed",
    sizeGroup: "Small",
    staffRequired: 1,
    slotStart: "2026-11-25T09:00:00+07:00",
    services: [{ serviceId: "s1", isDone: false }],
    staff: [{ staffId: "st1", fullName: "Lê Minh Tâm", isHolding: true }],
    createdAt: "",
    updatedAt: "",
  };

  const html = renderWithClient(
    React.createElement(RescheduleSpaDialog, {
      appointment,
      onClose() {},
      fallbackFocusRef: { current: null },
    }),
    { staffData: mockStaffPage },
  );

  assert.ok(html.includes("Nhân viên spa phụ trách, cần 1 người"));
  assert.ok(html.includes("Lê Minh Tâm"));
  // Lễ tân và nhân viên không active bị loại
  assert.ok(!html.includes("Nguyễn Văn Lễ Tân"));
  assert.ok(!html.includes("Trần Thị Cũ"));
});

test("RescheduleHotelDialog: Pending chỉ có 4 ô, không hiện chọn chuồng; Confirmed hiện chọn chuồng phù hợp", () => {
  const confirmedHotel = {
    appointmentId: HOTEL_ID,
    type: "Hotel",
    customerId: "c1",
    petId: "p1",
    status: "Confirmed",
    sizeGroup: "Small",
    plannedCheckIn: "2026-11-25T09:00:00+07:00",
    plannedCheckOut: "2026-11-27T12:00:00+07:00",
    cageId: "cage-01",
    createdAt: "",
    updatedAt: "",
  };
  const pendingHotel = { ...confirmedHotel, status: "Pending", cageId: null };

  const pendingHtml = renderWithClient(
    React.createElement(RescheduleHotelDialog, {
      appointment: pendingHotel,
      onClose() {},
      fallbackFocusRef: { current: null },
    }),
  );

  assert.ok(pendingHtml.includes("Đổi lịch lưu trú LH-5F1C2A9B"));
  assert.ok(pendingHtml.includes("Ngày nhận") && pendingHtml.includes("Giờ nhận"));
  assert.ok(pendingHtml.includes("Ngày trả") && pendingHtml.includes("Giờ trả"));
  assert.ok(!pendingHtml.includes("Nhân viên"));
  assert.ok(!pendingHtml.includes("Đang tải danh sách chuồng"));
  assert.ok(!pendingHtml.includes(">Chuồng<"));

  const loadingHtml = renderWithClient(
    React.createElement(RescheduleHotelDialog, {
      appointment: confirmedHotel,
      onClose() {},
      fallbackFocusRef: { current: null },
    }),
  );
  assert.ok(loadingHtml.includes("Đang tải danh sách chuồng…"));

  const cagesData = {
    page: 1,
    pageSize: 100,
    total: 4,
    items: [
      { cageId: "cage-01", code: "C1", species: "Dog", sizeGroup: "Small", isActive: true, occupant: null },
      { cageId: "cage-02", code: "C2", species: "Dog", sizeGroup: "Small", isActive: true, occupant: null },
      { cageId: "cage-03", code: "C3", species: "Dog", sizeGroup: "Large", isActive: true, occupant: null },
      { cageId: "cage-04", code: "C4", species: "Cat", sizeGroup: "Small", isActive: true, occupant: null },
    ],
  };
  const confirmedHtml = renderWithClient(
    React.createElement(RescheduleHotelDialog, {
      appointment: confirmedHotel,
      onClose() {},
      fallbackFocusRef: { current: null },
    }),
    {
      cagesData,
      petData: { petId: "p1", customerId: "c1", name: "Bông", species: "Dog", weightKg: 4, sizeGroup: "Small", isActive: true },
    },
  );
  assert.ok(confirmedHtml.includes(">Chuồng<"));
  assert.ok(confirmedHtml.includes("C1 (giữ nguyên)"));
  assert.ok(confirmedHtml.includes(">C2<"));
  assert.ok(!confirmedHtml.includes(">C3<") && !confirmedHtml.includes(">C4<"));

  const mismatch = renderWithClient(
    React.createElement(RescheduleHotelDialog, {
      appointment: { ...confirmedHotel, sizeGroup: "Large" },
      onClose() {},
      fallbackFocusRef: { current: null },
    }),
    { cagesData, petData: { petId: "p1", species: "Dog" } },
  );
  assert.match(mismatch, /Chuồng hiện tại không còn phù hợp/);
  assert.doesNotMatch(mismatch, /value="cage-01"/);
  assert.match(mismatch, /<option value="cage-03">C3<\/option>/);
  assert.match(mismatch, /<button[^>]*disabled=""[^>]*>Lưu thay đổi<\/button>/);
});

test("LiveAppointmentHeader: có nút Đổi lịch với Pending/Confirmed, không có với Completed", () => {
  const baseSpa = {
    appointmentId: SPA_ID,
    type: "Spa",
    customerId: "c1",
    petId: "p1",
    status: "Pending",
    sizeGroup: "Small",
    slotStart: "2026-11-25T09:00:00+07:00",
    services: [{ serviceId: "s1", isDone: false }],
    createdAt: "",
    updatedAt: "",
  };

  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
  client.setQueryData(petKeys.detail("p1"), { petId: "p1", name: "Cún", species: "Dog" });

  const renderHeader = (appt) =>
    renderToStaticMarkup(
      React.createElement(
        QueryClientProvider,
        { client },
        React.createElement(ToastProvider, null, React.createElement(LiveAppointmentHeader, { appointment: appt })),
      ),
    );

  const pendingHtml = renderHeader(baseSpa);
  assert.ok(pendingHtml.includes("Đổi lịch"));

  const confirmedHtml = renderHeader({ ...baseSpa, status: "Confirmed" });
  assert.ok(confirmedHtml.includes("Đổi lịch"));

  const completedHtml = renderHeader({ ...baseSpa, status: "Completed" });
  assert.ok(!completedHtml.includes("Đổi lịch"));
});

test("ConfirmDialog: hỗ trợ prop disabled chống bấm đúp và thể hiện aria-busy", () => {
  const normalHtml = renderToStaticMarkup(
    React.createElement(ConfirmDialog, {
      icon: "alert",
      title: "Nhân viên ngoài ca",
      description: "Mô tả",
      confirmLabel: "Vẫn xác nhận",
      cancelLabel: "Chọn lại",
      disabled: false,
      onConfirm() {},
      onCancel() {},
    }),
  );
  assert.ok(normalHtml.includes("Vẫn xác nhận"));
  assert.ok(normalHtml.includes("Chọn lại"));
  assert.ok(!normalHtml.includes('aria-busy="true"'));

  const disabledHtml = renderToStaticMarkup(
    React.createElement(ConfirmDialog, {
      icon: "alert",
      title: "Nhân viên ngoài ca",
      description: "Mô tả",
      confirmLabel: "Đang lưu…",
      cancelLabel: "Chọn lại",
      disabled: true,
      onConfirm() {},
      onCancel() {},
    }),
  );
  assert.ok(disabledHtml.includes("Đang lưu…"));
  assert.ok(disabledHtml.includes('aria-busy="true"'));
  const disabledMatches = disabledHtml.match(/disabled/g);
  assert.ok(disabledMatches && disabledMatches.length >= 2);
});
