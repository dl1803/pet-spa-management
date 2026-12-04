import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { PathParamsContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
register("./typescript-loader.mjs", import.meta.url);

const { default: MainLayout } = await import("../app/(main)/layout.tsx");
const { ToastProvider } = await import("../components/feedback/toast.tsx");
const { AppointmentDetailScreen } = await import("../features/appointments/screens/appointment-detail-screen.tsx");
const { AppointmentsScreen } = await import("../features/appointments/screens/appointments-screen.tsx");
const { HistoryCard } = await import("../features/history/components/history-card.tsx");
const { appointmentKeys } = await import("../lib/queries/appointments.ts");
const { notificationKeys } = await import("../lib/queries/notifications.ts");
const { isBookableSpaSlot, markPastSpaSlots } = await import("../lib/queries/spa-slots.ts");

test("giờ spa theo giờ cửa hàng khóa mốc đã tới dù API còn báo Available", () => {
  const date = "2026-12-02";
  const now = Date.parse("2026-12-02T03:00:00Z");
  const slots = {
    durationMinutes: 30,
    staffRequired: 1,
    bufferMinutes: 15,
    slots: [
      { time: "09:00", group: "Morning", status: "Available" },
      { time: "10:00", group: "Morning", status: "Available" },
      { time: "11:00", group: "Morning", status: "Full" },
      { time: "12:00", group: "Afternoon", status: "Available" },
    ],
  };
  assert.deepEqual(markPastSpaSlots(slots, date, now).slots.map(({ status }) => status),
    ["Past", "Past", "Full", "Available"]);
  assert.equal(markPastSpaSlots(slots, "2026-12-03", now).slots[0].status, "Available");
  assert.equal(slots.slots[0].status, "Available");
  assert.equal(isBookableSpaSlot(slots, date, "10:00", now - 1), true);
  assert.equal(isBookableSpaSlot(slots, date, "10:00", now), false);
  assert.equal(isBookableSpaSlot(slots, date, "11:00", now), false);
  assert.equal(isBookableSpaSlot(undefined, date, "12:00", now), false);
});

const hotel = {
  appointmentId: "hotel-1",
  petId: "pet-1",
  petName: "Miu",
  type: "Hotel",
  status: "Completed",
  plannedCheckIn: "2026-12-02T17:30:00+07:00",
  plannedCheckOut: "2026-12-03T17:30:00+07:00",
  actualCheckOut: "2026-12-02T16:47:00+07:00",
  cageId: "internal-id",
  createdAt: "2026-12-01T16:00:00+07:00",
};

function render(element, appointment = hotel, payments = [], data = []) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(appointmentKeys.list({}), [appointment]);
  queryClient.setQueryData(appointmentKeys.detail(appointment.appointmentId), appointment);
  queryClient.setQueryData(appointmentKeys.payments(appointment.appointmentId), payments);
  for (const [key, value] of data) queryClient.setQueryData(key, value);
  return renderToStaticMarkup(
    h(QueryClientProvider, { client: queryClient }, h(ToastProvider, null,
      h(AppRouterContext.Provider, { value: {} },
        h(PathParamsContext.Provider, { value: { appointmentId: appointment.appointmentId } },
          h(SearchParamsContext.Provider, { value: new URLSearchParams() }, element))))),
  );
}

test("an early hotel checkout keeps planned nights and actual checkout distinguishable in history", () => {
  const html = render(h(HistoryCard, { appointment: hotel }));
  assert.match(html, /Nhận dự kiến[^<]*17:30[^<]*trả dự kiến[^<]*17:30/);
  assert.match(html, /Trả thực tế[^<]*16:47/);
  assert.match(html, /1 đêm tính phí theo lịch/);
});

test("hotel detail shows the recorded checkout and paid stay without a spa payment action or internal cage ID", () => {
  const html = render(h(AppointmentDetailScreen), hotel, [
    { paymentId: "payment-1", kind: "Stay", amount: 190000, status: "Paid", method: "Cash" },
  ]);
  assert.match(html, /Trả thực tế/);
  assert.match(html, /16:47/);
  assert.match(html, /Tiến trình lịch hẹn/);
  assert.match(html, /190\.000đ/);
  assert.match(html, /Đã thanh toán/);
  assert.match(html, /Tiền mặt/);
  assert.doesNotMatch(html, /Thanh toán trực tuyến|internal-id/);
});

test("hotel detail displays the public cage code and falls back for older data", () => {
  const withCode = render(h(AppointmentDetailScreen), { ...hotel, cageCode: "QA-S1" });
  assert.match(withCode, />QA-S1</);
  assert.doesNotMatch(withCode, /internal-id|Đã xếp chuồng/);
  assert.match(render(h(AppointmentDetailScreen), { ...hotel, cageCode: null }), /Đã xếp chuồng/);
  assert.doesNotMatch(render(h(AppointmentDetailScreen), { ...hotel, cageId: null }), /Đã xếp chuồng/);
});

test("spa detail presents finished and pending services with each service's own data", () => {
  const html = render(h(AppointmentDetailScreen), {
    ...hotel,
    type: "Spa",
    status: "InProgress",
    services: [
      { serviceId: "nail", name: "Cắt móng", isDone: true, doneAt: hotel.actualCheckOut, note: "Đã giũa móng" },
      { serviceId: "shower", name: "Tắm", isDone: false },
    ],
  });
  assert.match(html, /Cắt móng/);
  assert.match(html, /16:47/);
  assert.match(html, /Đã giũa móng/);
  assert.match(html, /Tắm/);
  assert.match(html, /Chưa xong/);
});

test("a cancelled hotel appointment keeps paid history and hides an unpaid balance", () => {
  const html = render(h(AppointmentDetailScreen), { ...hotel, status: "Cancelled", actualCheckOut: null }, [
    { paymentId: "paid", kind: "Stay", amount: 190000, status: "Paid", method: "Cash" },
    { paymentId: "unpaid", kind: "LateFee", amount: 52000, status: "Unpaid" },
  ]);
  assert.match(html, /190\.000đ/);
  assert.match(html, /Đã thanh toán/);
  assert.doesNotMatch(html, /52\.000đ|Chưa thanh toán|Trả thực tế/);
});

test("an unpaid completed spa appointment still offers online payment", () => {
  const html = render(h(AppointmentDetailScreen), { ...hotel, type: "Spa" }, [
    { paymentId: "spa-1", kind: "Spa", amount: 28000, status: "Unpaid" },
  ]);
  assert.match(html, /28\.000đ/);
  assert.match(html, /Thanh toán trực tuyến/);
});

test("a cancelled spa only shows confirmation when evidenced, independently of staff assignment", () => {
  const appointment = { ...hotel, type: "Spa", status: "Cancelled", actualCheckOut: null,
    staff: [{ staffId: "assigned", isHolding: false, assignedAt: hotel.createdAt }] };
  const key = notificationKeys.progress(appointment.appointmentId);
  const confirmed = render(h(AppointmentDetailScreen), appointment, [], [[key, [{ type: "ConfirmedAssigned" }]]]);
  assert.match(confirmed, /Đã xác nhận/);
  const pending = render(h(AppointmentDetailScreen), appointment, [], [[key, []]]);
  assert.doesNotMatch(pending, /Đã xác nhận|Đã tiếp nhận/);
  const received = render(h(AppointmentDetailScreen), { ...appointment, cancelReason: "CostNotConfirmed" }, [], [[key, []]]);
  assert.match(received, /Đã tiếp nhận/);
  assert.doesNotMatch(received, /Đang thực hiện/);
});

test("customer shell puts a skip link before the header with a keyboard-focusable target", () => {
  const html = render(h(MainLayout, null, h("h1", null, "Đặt lịch")));
  assert.match(html, /href="#main-content"[^>]*>Đến nội dung chính<\/a><header/);
  assert.match(html, /<main id="main-content" tabindex="-1"/);
});

test("appointment list offers an explicit refresh while keeping the list visible", () => {
  const html = render(h(AppointmentsScreen));
  assert.match(html, /<button[^>]*>Cập nhật lịch<\/button>/);
});
