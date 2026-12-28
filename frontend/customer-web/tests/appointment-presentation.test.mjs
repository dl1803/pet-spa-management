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
const { HotelBookingSummary } = await import("../features/booking/components/hotel-booking-summary.tsx");
const { NotificationItem } = await import("../components/domain/notification-item.tsx");
const { HomeScreen } = await import("../features/home/screens/home-screen.tsx");
const { AppointmentDetailsCard } = await import("../features/appointments/components/appointment-details-card.tsx");
const { AppointmentTicket } = await import("../components/domain/appointment-ticket.tsx");
const { PaymentResultAlert } = await import("../features/appointments/components/payment-result-alert.tsx");
const { getPaymentResultState, PAYMENT_RESULT_MAX_CHECKS } = await import("../lib/payments.ts");
const { getPetFormReturnPath, ROUTES, withQuery } = await import("../lib/routes.ts");
const { hotelKeys } = await import("../lib/queries/hotel.ts");
const { serviceKeys } = await import("../lib/queries/services.ts");
const { meKeys } = await import("../lib/queries/me.ts");
const { LoginScreen } = await import("../features/auth/screens/login-screen.tsx");
const { RegisterScreen } = await import("../features/auth/screens/register-screen.tsx");
const { validateRegisterPassword, getRegisterPasswordError } = await import("../features/auth/forms.ts");
const { ApiError } = await import("../lib/api/errors.ts");
const { appointmentKeys } = await import("../lib/queries/appointments.ts");
const { useAppointmentPayments } = await import("../lib/queries/payments.ts");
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

test("home shows both booking paths, account name and current hotel prices without inventing a missing row", () => {
  const html = render(h(HomeScreen), hotel, [], [
    [meKeys.all, { fullName: "Mai An" }],
    [hotelKeys.pricing, { pricing: [{ species: "Rabbit", sizeGroup: "Small", pricePerNight: 32000, foodPerNight: 7000 }], lateFeePerBlock: 9000 }],
  ]);
  for (const text of ["Mai An", "Giá lưu trú mỗi đêm", "32.000đ", "7.000đ", "39.000đ", "9.000đ", "Nhóm kích cỡ dự kiến", "Trước khi đặt lịch"])
    assert.ok(html.includes(text), text);
  assert.match(html, /href="\/dat-lich\/spa"/);
  assert.match(html, /href="\/dat-lich\/luu-tru"/);
  assert.match(render(h(HomeScreen), hotel, [], [[hotelKeys.pricing, { pricing: [], lateFeePerBlock: 0 }]]), /Chưa có giá lưu trú/);
});

test("new pets may return to either booking flow, with the actual created pet", () => {
  for (const path of [ROUTES.spaBooking, ROUTES.hotelBooking]) {
    assert.equal(withQuery(getPetFormReturnPath(path), { petId: "new-1" }), path + "?petId=new-1");
  }
  for (const other of [null, "/ho-so", "https://example.com", "//example.com"]) assert.equal(getPetFormReturnPath(other), ROUTES.pets);
});

test("appointment ticket shows an actionable current cost request and assigned service from detail", () => {
  const appointment = { ...hotel, type: "Spa", status: "Received", slotStart: hotel.createdAt,
    services: [{ serviceId: "bath", name: "Tắm", isDone: false }], staff: [{ fullName: "An" }],
    pendingCostConfirmation: { expiresAt: "2099-01-01T00:00:00+07:00" } };
  const ticket = (row) => render(h(AppointmentTicket, { appointment: row, petName: "Miu", species: "Cat", todayKey: "2026-12-01" }), row);
  assert.match(ticket(appointment), /Nhân viên An/);
  assert.match(ticket(appointment), /Cần bạn xác nhận chi phí mới/);
  assert.doesNotMatch(ticket({ ...appointment, pendingCostConfirmation: { expiresAt: hotel.createdAt } }), /Cần bạn xác nhận chi phí mới/);
});

test("detail uses the assigned cage code and separates current catalog estimates from historical service lines", () => {
  const data = [[serviceKeys.list(), [{ serviceId: "bath", pricing: [{ species: "Cat", sizeGroup: "Medium", price: 35000, durationMinutes: 25 }] }]]];
  const spa = { ...hotel, type: "Spa", status: "Received", sizeGroup: "Medium", services: [{ serviceId: "bath", name: "Tắm", isDone: false }] };
  const current = render(h(AppointmentDetailsCard, { appointment: spa, species: "Cat" }), spa, [], data);
  assert.match(current, /35\.000đ/);
  assert.match(current, /25 phút/);
  const cancelled = { ...spa, status: "Cancelled" };
  const cancelledHtml = render(h(AppointmentDetailsCard, { appointment: cancelled, species: "Cat" }), cancelled, [], data);
  assert.match(cancelledHtml, /Giá tham khảo hiện tại: 35\.000đ · 25 phút/);
  assert.doesNotMatch(cancelledHtml, /Tạm tính|tại thời điểm đặt|Chưa xong/);
  const old = { ...spa, status: "Completed" };
  const history = render(h(AppointmentDetailsCard, { appointment: old, species: "Cat" }), old, [], data);
  assert.match(history, /tại thời điểm đặt/);
  assert.doesNotMatch(history, /35\.000đ/);
  assert.match(render(h(AppointmentDetailsCard, { appointment: { ...hotel, cageCode: "CAT-09" } })), /CAT-09/);
  const missing = render(h(AppointmentDetailsCard, { appointment: hotel }));
  assert.match(missing, /Chưa có thông tin mã chuồng/);
  assert.doesNotMatch(missing, /internal-id/);
});

test("completed history includes actual payments and preserves an unpaid late fee", () => {
  const html = render(h(HistoryCard, { appointment: hotel }), hotel, [
    { paymentId: "stay", kind: "Stay", status: "Paid", amount: 250000, method: "Cash" },
    { paymentId: "fee", kind: "LateFee", status: "Unpaid", amount: 18000 },
  ]);
  for (const value of ["Tiền lưu trú", "250.000đ", "Đã thanh toán", "Tiền mặt", "Phí trả muộn", "18.000đ", "Chưa thanh toán"])
    assert.ok(html.includes(value), value);
});

test("hotel detail selects the current nightly rates for the pet and shows the current late fee separately", () => {
  const appointment = { ...hotel, sizeGroup: "Medium" };
  const rates = [[hotelKeys.pricing, { pricing: [
    { species: "Dog", sizeGroup: "Medium", foodPerNight: 95000 },
    { species: "Cat", sizeGroup: "Small", foodPerNight: 85000 },
    { species: "Cat", sizeGroup: "Medium", pricePerNight: 130000, foodPerNight: 12000 },
  ], lateFeePerBlock: 18000 }]];
  const detail = (species) => render(h(AppointmentDetailsCard, { appointment, species }), appointment, [], rates);
  const html = detail("Cat");
  assert.match(html, /142\.000đ\/đêm/);
  assert.match(html, /Chỗ ở 130\.000đ \+ thức ăn 12\.000đ/);
  assert.match(html, /Mức hiện hành: 18\.000đ mỗi kỳ tính phí/);
  assert.doesNotMatch(html, /95\.000đ|85\.000đ/);
  assert.doesNotMatch(detail("Rabbit"), /Đơn giá hiện hành|NaN/);
});

test("payment return stops after five successful reads and makes no claim about the bank debit", () => {
  const unpaid = { status: "Unpaid" };
  assert.equal(getPaymentResultState(unpaid, PAYMENT_RESULT_MAX_CHECKS - 1), "checking");
  assert.equal(getPaymentResultState(unpaid, PAYMENT_RESULT_MAX_CHECKS), "failed");
  assert.equal(getPaymentResultState({ status: "Paid" }, 1), "success");
  const html = render(h(PaymentResultAlert, { state: "failed", payment: undefined }));
  assert.match(html, /kiểm tra giao dịch/);
  assert.doesNotMatch(html, /chưa bị trừ tiền|Thử lại/);
});

test("a second gateway attempt begins its own verification even when detail and the first attempt were cached", () => {
  function PollCount({ refCode }) {
    const query = useAppointmentPayments(hotel.appointmentId, { enabled: true, isPolling: true, returnRef: refCode });
    return h("output", null, query.checkCount);
  }
  const key = [...appointmentKeys.payments(hotel.appointmentId), "gateway-return", "first"];
  const oldResults = Array.from({ length: 5 }, () => [key, [{ kind: "Spa", status: "Unpaid" }]]);
  assert.match(render(h(PollCount, { refCode: "first" }), hotel, [], oldResults), /<output>5<\/output>/);
  assert.match(render(h(PollCount, { refCode: "second" }), hotel, [], oldResults), /<output>0<\/output>/);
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
    { paymentId: "spa-1", appointmentId: "a2800001-1111-4444-8888-000000000001", kind: "Spa", amount: 28000, status: "Unpaid" },
  ]);
  assert.match(html, /28\.000đ/);
  assert.match(html, /Thanh toán trực tuyến/);
  assert.match(html, /Chuyển khoản QR/);
  assert.match(html, /LHA2800001/);
});

test("VietQR giữ đích nhận và tham chiếu, điền số tiền cùng mã lịch và kiểm tra CRC", async () => {
  const { buildTransfer } = await import("../lib/transfer.ts");
  const id = "a2800001-1111-4444-8888-000000000001";
  assert.deepEqual(buildTransfer(id, 250000), {
    content: "LHA2800001",
    qr: "00020101021238630010A000000727013300069710250119PSP26048155000005300208QRIBFTTA530370454062500005802VN62330515MOMOW2W122895130810LHA2800001630410F4",
  });
  for (const amount of [0, -1000, 1.5, NaN, Infinity, 1e12]) assert.equal(buildTransfer(id, amount), null);
  assert.equal(buildTransfer("", 250000), null);
});

test("chỉ hiện QR lưu trú khi đến bước thanh toán và đã chốt chi phí", () => {
  const appointment = { ...hotel, status: "Confirmed", appointmentId: "a2800001-1111-4444-8888-000000000001" };
  const stay = { appointmentId: appointment.appointmentId, paymentId: "stay", kind: "Stay", amount: 190000, status: "Unpaid" };
  const screen = (changes, payment = stay) => render(h(AppointmentDetailScreen), { ...appointment, ...changes }, [payment]);
  assert.match(screen({}), /Chuyển khoản QR.*0976064570.*LHA2800001.*190\.000đ/);
  assert.doesNotMatch(screen({}, { ...stay, status: "Paid" }), /Chuyển khoản QR/);
  assert.doesNotMatch(screen({ status: "Cancelled" }), /Chuyển khoản QR/);
  assert.doesNotMatch(screen({ status: "InStay" }), /Chuyển khoản QR/);
  assert.doesNotMatch(screen({ pendingCostConfirmation: { status: "Pending", expiresAt: hotel.createdAt } }), /Chuyển khoản QR/);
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

test("hotel estimate displays a combined nightly rate from the same availability quote as the total", () => {
  const props = {
    pet: { species: "Dog", sizeGroup: "Medium", name: "Milo" }, lateFeePerBlock: 50000,
    checkInText: null, checkOutText: null, checkOutInvalid: false, submitError: null, lockReason: null,
    rate: { pricePerNight: 100000, foodPerNight: 20000 },
  };
  for (const [total, nightly] of [[310000, "155.000đ"], [240000, "120.000đ"]]) {
    const html = render(h(HotelBookingSummary, { ...props, quote: { nights: 2, estimatedAmount: total } }));
    assert.ok(html.includes(`2 đêm × ${nightly}`));
    assert.ok(html.includes(total.toLocaleString("vi-VN") + "đ"));
    assert.doesNotMatch(html, /100\.000đ|20\.000đ \+|Thức ăn \/ đêm/);
  }
  const loading = render(h(HotelBookingSummary, { ...props, quote: null }));
  assert.doesNotMatch(loading, /100\.000đ|Tiền lưu trú/);
});

test("cost notifications link to the appointment regardless of their read state", () => {
  for (const isRead of [false, true]) {
    const html = render(h(NotificationItem, {
      todayKey: "2026-12-01", notification: { notificationId: "notice-1", appointmentId: hotel.appointmentId,
        type: "CostConfirmation", message: "Cửa hàng đã gửi yêu cầu.", createdAt: hotel.createdAt, isRead },
    }));
    assert.match(html, /href="\/lich-hen\/hotel-1"/);
    assert.match(html, /Xem lịch hẹn/);
    assert.doesNotMatch(html, /Xem và xác nhận/);
  }
});

test("registration explains password requirements and only maps password-specific server errors to that field", () => {
  const html = render(h(RegisterScreen));
  assert.match(html, /aria-describedby="register-password-hint"/);
  assert.match(html, /id="register-password-hint"[^>]*>[^<]*6 ký tự/);
  for (const invalid of ["", "Aa1!", "abcd1!", "ABCD1!", "Abcde!", "Abcde1"]) {
    assert.equal(typeof validateRegisterPassword(invalid), "string");
  }
  assert.equal(validateRegisterPassword("Abcd1!"), true);
  const detail = "Mật khẩu chưa đạt yêu cầu: tối thiểu 6 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.";
  const serverError = (detail, status = 400) => new ApiError({ kind: "http", status, code: "VALIDATION_ERROR", detail });
  assert.ok(getRegisterPasswordError(serverError(detail)));
  assert.equal(getRegisterPasswordError(serverError("Email không đúng định dạng.")), null);
  assert.equal(getRegisterPasswordError(serverError(detail, 500)), null);
});

test("each customer auth form renders one copy of its controls inside a fieldset disabled before hydration", () => {
  for (const [screen, names] of [
    [LoginScreen, ["phone", "password"]],
    [RegisterScreen, ["fullName", "phone", "email", "password", "confirmPassword"]],
  ]) {
    const html = render(h(screen));
    const form = html.match(/<form\b[^>]*method="post"[^>]*>\s*<fieldset\b[^>]*disabled=""[^>]*>(.*?)<\/fieldset>\s*<\/form>/s);
    assert.ok(form);
    assert.deepEqual(Array.from(form[1].matchAll(/<input\b[^>]* name="([^"]+)"/g), (input) => input[1]), names);
    assert.match(form[1], /<button\b[^>]*type="submit"/);
  }
});

test("home highlights an in-store pet first, links live cost requests and hides the card without eligible appointments", () => {
  const later = { ...hotel, appointmentId: "later", petName: "Milo", status: "Confirmed",
    plannedCheckIn: "2099-01-01T09:00:00+07:00", plannedCheckOut: "2099-01-02T09:00:00+07:00" };
  const current = { ...hotel, status: "InStay", pendingCostConfirmation: { expiresAt: "2099-01-01T09:00:00+07:00" } };
  const list = (items) => [[appointmentKeys.list({}), items]];
  const active = render(h(HomeScreen), current, [], list([later, current]));
  assert.match(active, /Miu đang ở cửa hàng/);
  assert.match(active, /Cần bạn xác nhận chi phí mới/);
  assert.match(active, /role="timer"/);
  assert.match(active, /Xem và xác nhận/);
  const old = { ...hotel, status: "Pending", plannedCheckIn: "2000-01-01T09:00:00+07:00" };
  const upcoming = render(h(HomeScreen), later, [], list([old, later]));
  assert.match(upcoming, /Milo/);
  assert.doesNotMatch(upcoming, /đang ở cửa hàng|Xem và xác nhận/);
  const empty = render(h(HomeScreen), hotel, [], list([hotel, old, { ...later, status: "Cancelled" }]));
  assert.doesNotMatch(empty, /Xem lịch hẹn|Xem và xác nhận|Milo|Miu/);
  assert.match(empty, /Danh mục dịch vụ spa/);
});

test("Lịch sử spa dẫn tới thanh toán và đặt lại đúng dịch vụ", () => {
  const item = { ...hotel, type: "Spa", slotStart: hotel.plannedCheckIn, slotEnd: hotel.plannedCheckOut,
    services: [{ serviceId: "groom", name: "Tắm" }, { serviceId: "trim", name: "Tỉa" }] };
  const html = render(h(HistoryCard, { appointment: item }), item, [{ paymentId: "p", kind: "Spa", status: "Unpaid", amount: 120000 }]);
  assert.match(html, /Xem và thanh toán/);
  assert.ok(html.includes("/lich-hen/hotel-1"));
  assert.ok(html.includes("/dat-lich/spa?petId=pet-1&amp;serviceIds=groom%2Ctrim"));
});

test("Ứng dụng chỉ in khoản đã thu và cho làm mới khoản đang chờ", () => {
  const item = { ...hotel, type: "Spa" };
  const payment = { paymentId: "p", appointmentId: "aabbccdd", kind: "Spa", amount: 120000 };
  const unpaid = render(h(AppointmentDetailScreen), item, [{ ...payment, status: "Unpaid" }]);
  for (const text of ["Cập nhật trạng thái", "Sao chép số tiền", "Sao chép nội dung chuyển khoản", "Tải mã QR"]) assert.ok(unpaid.includes(text));
  assert.ok(!unpaid.includes("Lưu PDF"));
  const paid = render(h(AppointmentDetailScreen), item, [{ ...payment, status: "Paid", method: "Cash" }]);
  assert.ok(paid.includes("Lưu PDF"));
  assert.doesNotMatch(paid, /Tải mã QR|Cập nhật trạng thái/);
});

test("Đánh dấu đã đọc qua nhiều trang, bỏ qua mục trùng và đếm lỗi riêng", async () => {
  const { markAllRead } = await import("../lib/queries/notifications.ts");
  const ids = [];
  const failed = await markAllRead(async ({ page }) => ({
    total: 4, pageSize: 2, unread: 3,
    items: page === 1 ? [{ notificationId: "a", isRead: true }, { notificationId: "b" }]
      : [{ notificationId: "b" }, { notificationId: "c" }],
  }), async (id) => {
    ids.push(id);
    if (id === "b") throw new Error();
  });
  assert.deepEqual(ids, ["b", "c"]);
  assert.equal(failed, 1);
});
