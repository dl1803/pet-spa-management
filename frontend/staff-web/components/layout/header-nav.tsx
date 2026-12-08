"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import type { StaffRole } from "@/lib/api/types";
import { STAFF_ROLE_LABELS } from "@/lib/labels";
import { ROUTES } from "@/lib/routes";
import { Dropdown, dropdownItemClass } from "./dropdown";
import { onDarkFocusClass } from "./header-styles";

type MenuItem = {
  href: string;
  label: string;
  icon: IconName;
  roles: readonly StaffRole[];
};

const ALL_ROLES: readonly StaffRole[] = ["Receptionist", "SpaStaff"];
const RECEPTIONIST_ONLY: readonly StaffRole[] = ["Receptionist"];
const SPA_STAFF_ONLY: readonly StaffRole[] = ["SpaStaff"];

// Thứ tự menu theo UI-Screens mục 2.1 (Lễ tân và Nhân viên spa dùng chung một khung).
const NAV_ITEMS: MenuItem[] = [
  { href: ROUTES.appointments, label: "Lịch hẹn", icon: "calendar", roles: ALL_ROLES },
  { href: ROUTES.checkIn, label: "Tiếp nhận", icon: "clipboard", roles: RECEPTIONIST_ONLY },
  { href: ROUTES.checkOut, label: "Trả thú cưng", icon: "handover", roles: RECEPTIONIST_ONLY },
  { href: ROUTES.customers, label: "Khách hàng", icon: "users", roles: RECEPTIONIST_ONLY },
  { href: ROUTES.booking, label: "Đặt lịch thay", icon: "calendar-plus", roles: RECEPTIONIST_ONLY },
  { href: ROUTES.cages, label: "Chuồng", icon: "grid", roles: RECEPTIONIST_ONLY },
  { href: ROUTES.payments, label: "Thanh toán", icon: "wallet", roles: RECEPTIONIST_ONLY },
  { href: ROUTES.workHistory, label: "Lịch sử công việc", icon: "history", roles: SPA_STAFF_ONLY },
  { href: ROUTES.services, label: "Dịch vụ", icon: "list", roles: SPA_STAFF_ONLY },
];

const NOTIFICATION_ITEM: MenuItem = {
  href: ROUTES.notifications,
  label: "Thông báo",
  icon: "bell",
  roles: SPA_STAFF_ONLY,
};

const ACCOUNT_ITEMS: MenuItem[] = [
  { href: ROUTES.profile, label: "Hồ sơ cá nhân", icon: "user", roles: ALL_ROLES },
  { href: ROUTES.services, label: "Danh mục dịch vụ", icon: "list", roles: RECEPTIONIST_ONLY },
];

function canSee(item: MenuItem, role: StaffRole | null) {
  return role !== null && item.roles.includes(role);
}

function isUnder(pathname: string | null, base: string) {
  if (!pathname) return false;
  return pathname === base || pathname.startsWith(`${base}/`);
}

const navItemClass = `inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-control px-[13px] max-[1180px]:h-auto max-[1180px]:min-h-11 max-[1180px]:gap-1.5 max-[1180px]:whitespace-normal max-[1180px]:px-2 max-[1180px]:py-1 max-[1180px]:text-xs ${onDarkFocusClass}`;
const navItemIdleClass = "font-medium text-on-dark hover:bg-white/[.08] hover:text-white";
const navItemActiveClass = "bg-white font-semibold text-lagoon-700 hover:bg-white hover:text-lagoon-700";

const iconButtonClass = `relative grid size-11 place-items-center rounded-control ${onDarkFocusClass}`;
const chipClass = "flex h-11 items-center gap-2.5 whitespace-nowrap rounded-full border border-white/25 pl-1 pr-2.5 text-sm font-medium text-white max-[860px]:gap-1 max-[860px]:pr-1.5";
const disabledMenuItemClass = "flex w-full cursor-not-allowed items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-left text-sm text-muted";

function AccountAvatar() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-apricot-100 text-apricot-700">
      <Icon name="user" />
    </span>
  );
}

type HeaderNavProps = {
  pathname: string | null;
  // null khi chưa có phiên đăng nhập: chỉ hiện logo, chưa hiện mục menu nào.
  role: StaffRole | null;
  accountName?: string | null;
  // Đang khôi phục phiên: thay chữ “Chưa đăng nhập” bằng ô chờ.
  pending?: boolean;
  // Số thông báo chưa đọc của Nhân viên spa; 0 hoặc null/undefined thì ẩn chấm đỏ.
  unreadNotifications?: number | null;
  // Có hàm này thì nút Đăng xuất hoạt động; không có thì nút bị vô hiệu hóa.
  onLogout?: () => void;
};

export function HeaderNav({ pathname, role, accountName, pending = false, unreadNotifications = null, onLogout }: HeaderNavProps) {
  const navItems = NAV_ITEMS.filter((item) => canSee(item, role));
  const accountItems = ACCOUNT_ITEMS.filter((item) => canSee(item, role));
  const showNotifications = canSee(NOTIFICATION_ITEM, role);
  const notificationsActive = isUnder(pathname, NOTIFICATION_ITEM.href);
  const unread = unreadNotifications ?? 0;
  return (
    <>
      {navItems.length > 0 && (
        <nav
          aria-label="Menu nhân viên"
          className="flex min-w-0 flex-wrap items-center gap-0.5 max-[1180px]:order-last max-[1180px]:grid max-[1180px]:basis-full max-[1180px]:grid-cols-[repeat(auto-fit,minmax(88px,1fr))] max-[1180px]:items-stretch"
        >
          {navItems.map((item) => {
            const active = isUnder(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${navItemClass} ${active ? navItemActiveClass : navItemIdleClass}`}
              >
                <Icon name={item.icon} className="size-[18px] max-[1180px]:size-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {showNotifications && (
            <Link
              href={NOTIFICATION_ITEM.href}
              aria-label={unread > 0 ? `${NOTIFICATION_ITEM.label}, ${unread} chưa đọc` : NOTIFICATION_ITEM.label}
              title={NOTIFICATION_ITEM.label}
              aria-current={notificationsActive ? "page" : undefined}
              className={`${iconButtonClass} ${notificationsActive ? "bg-white text-lagoon-700" : "text-white hover:bg-white/10"}`}
            >
              <Icon name={NOTIFICATION_ITEM.icon} className="size-[22px]" />
              {unread > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-[3px] top-1 h-[18px] min-w-[18px] rounded-full border-2 border-lagoon-700 bg-danger px-[5px] text-center text-[11px] font-bold leading-[14px] text-white"
                >
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
        )}

        {role === null ? (
          <div className={`${chipClass} opacity-70`}>
            <AccountAvatar />
            <span className="max-[860px]:sr-only">{pending ? "Đang tải…" : "Chưa đăng nhập"}</span>
          </div>
        ) : (
          <Dropdown
            align="right"
            buttonClassName={`${chipClass} cursor-pointer hover:bg-white/10 ${onDarkFocusClass}`}
            label={
              <>
                <AccountAvatar />
                <span className="flex flex-col items-start text-left leading-[15px] max-[860px]:sr-only">
                  <span className="max-w-[14ch] truncate">{accountName?.trim() || "Tài khoản"}</span>
                  <small className="text-[11px] font-medium opacity-80">{STAFF_ROLE_LABELS[role]}</small>
                </span>
                <Icon name="chev-d" className="size-4 opacity-80" />
              </>
            }
          >
            {accountItems.map((item) => (
                <Link key={item.href} href={item.href} aria-current={isUnder(pathname, item.href) ? "page" : undefined}
                  className={dropdownItemClass}>
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
            ))}
            <div className="mx-1 my-1.5 h-px bg-line" />
            {onLogout ? (
              <button type="button" onClick={onLogout} className={dropdownItemClass}>
                <Icon name="logout" />
                Đăng xuất
              </button>
            ) : (
              <button type="button" disabled className={disabledMenuItemClass}>
                <Icon name="logout" />
                Đăng xuất
              </button>
            )}
          </Dropdown>
        )}
      </div>
    </>
  );
}

export function ActiveHeaderNav(props: Omit<HeaderNavProps, "pathname">) {
  return <HeaderNav pathname={usePathname()} {...props} />;
}
