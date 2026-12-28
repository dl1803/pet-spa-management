import type { StaffRole } from "@/lib/api/types";
import { ROUTES } from "@/lib/routes";
import { LOGIN_REASON_EXPIRED, LOGIN_REASON_PASSWORD_CHANGED, LOGIN_REASON_PASSWORD_RESET } from "./constants";

// Chỉ nhận đường dẫn nội bộ: bắt đầu bằng "/", không phải "//" và không có "\" (chống chuyển hướng ra ngoài).
export function getSafeNextPath(next: string | null): string | null {
  if (next === null || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  return next;
}

// Trang đích mặc định sau đăng nhập: Lễ tân và Nhân viên spa đều vào /lich-hen (cùng đường dẫn, màn khác nhau theo vai trò).
export function getLandingPath(next: string | null, staffRole?: StaffRole | null): string {
  const safe = getSafeNextPath(next);
  const authPaths = [ROUTES.login, ROUTES.resetPassword];
  // Màn đăng nhập / đặt lại mật khẩu không phải đích hợp lệ: tránh vòng lặp.
  if (safe === null || authPaths.some((path) => safe === path || safe.startsWith(`${path}?`) || safe.startsWith(`${path}/`))) {
    if (staffRole === "SpaStaff") return ROUTES.appointments;
    if (staffRole === "Receptionist") return ROUTES.appointments;
    return ROUTES.home;
  }
  return safe;
}

export type LoginPathReason =
  | typeof LOGIN_REASON_EXPIRED
  | typeof LOGIN_REASON_PASSWORD_CHANGED
  | typeof LOGIN_REASON_PASSWORD_RESET;

export function buildLoginPath(options: { next?: string | null; expired?: boolean; reason?: LoginPathReason } = {}): string {
  const params = new URLSearchParams();
  const next = getSafeNextPath(options.next ?? null);
  if (next !== null && next !== "/") params.set("next", next);
  if (options.reason) params.set("reason", options.reason);
  else if (options.expired) params.set("reason", LOGIN_REASON_EXPIRED);
  const query = params.toString();
  return query === "" ? ROUTES.login : `${ROUTES.login}?${query}`;
}
