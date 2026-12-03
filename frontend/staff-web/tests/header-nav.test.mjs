import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HeaderNav } from "../components/layout/header-nav.tsx";

const render = (role, pathname = null, extra = {}) =>
  renderToStaticMarkup(React.createElement(HeaderNav, { role, pathname, ...extra }));

function menuLabels(html) {
  const nav = html.match(/<nav\b[^>]*aria-label="Menu nhân viên"[\s\S]*?<\/nav>/)?.[0] ?? "";
  return [...nav.matchAll(/<span\b[^>]*>([^<]+)<\/span>/g)].map((match) => match[1]);
}

test("mọi biểu tượng menu đều có kích thước ở cả hai phía mốc 640px", () => {
  for (const role of ["Receptionist", "SpaStaff"]) {
    const nav = render(role).match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)[0];
    const icons = [...nav.matchAll(/<svg\b[^>]*class="([^"]*)"/g)];
    assert.equal(icons.length, role === "Receptionist" ? 7 : 3);
    for (const [, classes] of icons) {
      assert.match(classes, /(?:^|\s)size-\[18px\](?:\s|$)/);
      assert.match(classes, /max-\[640px\]:size-4/);
    }
  }
});

test("chưa có vai trò: không hiện menu, thông báo hay menu tài khoản", () => {
  const html = render(null);
  assert.deepEqual(menuLabels(html), []);
  assert.doesNotMatch(html, /aria-label="Thông báo"/);
  assert.match(html, /Chưa đăng nhập/);
  assert.doesNotMatch(html, /aria-expanded/);
});

test("Lễ tân thấy 7 mục theo đúng thứ tự, không có thông báo", () => {
  const html = render("Receptionist");
  assert.deepEqual(menuLabels(html), [
    "Lịch hẹn",
    "Tiếp nhận",
    "Trả thú cưng",
    "Khách hàng",
    "Đặt lịch thay",
    "Chuồng",
    "Thanh toán",
  ]);
  assert.doesNotMatch(html, /Lịch sử công việc/);
  assert.doesNotMatch(html, /aria-label="Thông báo"/);
  assert.match(html, /Lễ tân/);
  assert.match(html, /Hồ sơ cá nhân/);
  assert.match(html, /Danh mục dịch vụ/);
  assert.match(html, /Đăng xuất/);
});

test("Nhân viên spa thấy 3 mục và thông báo, không có mục của Lễ tân", () => {
  const html = render("SpaStaff");
  assert.deepEqual(menuLabels(html), ["Lịch hẹn", "Lịch sử công việc", "Dịch vụ"]);
  assert.match(html, /aria-label="Thông báo"/);
  assert.match(html, /Nhân viên spa/);
  assert.match(html, /Hồ sơ cá nhân/);
  assert.doesNotMatch(html, /Danh mục dịch vụ/);
  assert.doesNotMatch(html, /Tiếp nhận|Thanh toán|Đặt lịch thay/);
});

const AVAILABLE_HREFS = {
  Receptionist: ["/lich-hen", "/tiep-nhan", "/tra-thu-cung", "/khach-hang", "/dat-lich", "/chuong", "/thanh-toan", "/ho-so", "/dich-vu"],
  SpaStaff: ["/lich-hen", "/lich-su-cong-viec", "/dich-vu", "/thong-bao", "/ho-so"],
};

test("cả hai vai trò mở được hồ sơ và danh mục dịch vụ từ menu", () => {
  for (const role of ["Receptionist", "SpaStaff"]) {
    const html = render(role, "/lich-hen");
    const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map((match) => match[1]);
    assert.deepEqual(hrefs, AVAILABLE_HREFS[role]);
    assert.match(html, /<button\b[^>]*disabled=""[^>]*>[\s\S]*?Đăng xuất/);
  }
});

test("tên nhân viên từ phiên xuất hiện trong menu tài khoản", () => {
  assert.match(render("Receptionist", "/ho-so", { accountName: "Hạ Phương" }), /Hạ Phương/);
});

test("Nhân viên spa: Lịch hẹn đánh dấu aria-current khi đang ở /lich-hen", () => {
  const html = render("SpaStaff", "/lich-hen");
  assert.match(html, /<a\b[^>]*aria-current="page"[^>]*href="\/lich-hen"/);
  assert.doesNotMatch(html, /<a\b[^>]*aria-current="page"[^>]*href="\/lich-su-cong-viec"/);
});

test("Nhân viên spa: Lịch sử công việc và Thông báo đánh dấu aria-current khi đang ở trang đó", () => {
  const history = render("SpaStaff", "/lich-su-cong-viec");
  assert.match(history, /<a\b[^>]*aria-current="page"[^>]*href="\/lich-su-cong-viec"/);
  assert.doesNotMatch(history, /<a\b[^>]*aria-label="Thông báo"[^>]*aria-current/);

  const notifications = render("SpaStaff", "/thong-bao");
  assert.match(notifications, /<a\b[^>]*aria-label="Thông báo"[^>]*aria-current="page"/);
  assert.doesNotMatch(notifications, /<a\b[^>]*aria-current="page"[^>]*href="\/lich-su-cong-viec"/);
});

test("Lễ tân: Thanh toán là liên kết và đánh dấu aria-current khi đang ở trang đó", () => {
  const html = render("Receptionist", "/thanh-toan");
  assert.match(html, /<a\b[^>]*aria-current="page"[^>]*href="\/thanh-toan"/);
  assert.doesNotMatch(html, /<a\b[^>]*aria-current="page"[^>]*href="\/tiep-nhan"/);
});

test("có onLogout thì nút Đăng xuất hoạt động; không có thì bị vô hiệu hóa", () => {
  const withLogout = renderToStaticMarkup(React.createElement(HeaderNav, { role: "Receptionist", pathname: null, onLogout: () => {} }));
  assert.match(withLogout, /Đăng xuất/);
  assert.doesNotMatch(withLogout, /<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Đăng xuất/s);
  assert.match(render("Receptionist"), /<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Đăng xuất/s);
});

test("đang khôi phục phiên: hiện “Đang tải…” thay cho “Chưa đăng nhập”", () => {
  const html = renderToStaticMarkup(React.createElement(HeaderNav, { role: null, pathname: null, pending: true }));
  assert.match(html, /Đang tải…/);
  assert.doesNotMatch(html, /Chưa đăng nhập/);
});

test("Nhân viên spa: chuông thông báo hiện số chưa đọc, quá 99 thì hiện 99+, 0 hoặc null thì ẩn", () => {
  const five = render("SpaStaff", "/lich-hen", { unreadNotifications: 5 });
  assert.match(five, /aria-label="Thông báo, 5 chưa đọc"/);
  assert.ok(five.includes(">5<"));

  const over99 = render("SpaStaff", "/lich-hen", { unreadNotifications: 120 });
  assert.match(over99, /aria-label="Thông báo, 120 chưa đọc"/);
  assert.ok(over99.includes(">99+<"));

  const zero = render("SpaStaff", "/lich-hen", { unreadNotifications: 0 });
  assert.match(zero, /aria-label="Thông báo"/);
  assert.doesNotMatch(zero, /chưa đọc/);

  const reception = render("Receptionist", "/lich-hen", { unreadNotifications: 5 });
  assert.doesNotMatch(reception, /Thông báo/);
});
