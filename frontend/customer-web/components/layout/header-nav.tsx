"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { useLogout } from "@/lib/queries/auth";
import { ROUTES } from "@/lib/routes";
import { Dropdown, dropdownItemClass } from "./dropdown";
import { NotificationBell } from "./notification-bell";

function isUnder(pathname: string | null, base: string) {
  if (!pathname) return false;
  return pathname === base || pathname.startsWith(`${base}/`);
}

const navItemClass =
  "inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-control px-3.5 text-sm font-medium text-ink hover:bg-oat max-[980px]:h-11 max-[980px]:flex-col max-[980px]:justify-center max-[980px]:gap-0.5 max-[980px]:px-2 max-[980px]:text-xs";
const navItemActiveClass = "bg-lagoon-50 font-semibold text-lagoon-700 shadow-[inset_0_-2px_var(--color-lagoon)] hover:bg-lagoon-50";

export function HeaderNav({ pathname }: { pathname: string | null }) {
  const { mutate: logout, isPending: isLoggingOut } = useLogout();
  const bookingActive = isUnder(pathname, "/dat-lich");
  const notificationsActive = isUnder(pathname, ROUTES.notifications);

  return (
    <>
      <nav aria-label="Menu chính" className="order-3 flex w-full items-center justify-around border-t border-line/60 pt-1.5 min-[981px]:order-2 min-[981px]:w-auto min-[981px]:justify-start min-[981px]:gap-1 min-[981px]:border-0 min-[981px]:pt-0">
        <Link
          href={ROUTES.home}
          aria-current={pathname === ROUTES.home ? "page" : undefined}
          className={`${navItemClass} ${pathname === ROUTES.home ? navItemActiveClass : ""}`}
        >
          <Icon name="clipboard" />
          <span>Dịch vụ</span>
        </Link>
        <Link
          href={ROUTES.pets}
          aria-current={isUnder(pathname, ROUTES.pets) ? "page" : undefined}
          className={`${navItemClass} ${isUnder(pathname, ROUTES.pets) ? navItemActiveClass : ""}`}
        >
          <Icon name="paw" />
          <span>Thú cưng</span>
        </Link>
        <Dropdown
          buttonClassName={`${navItemClass} relative cursor-pointer ${bookingActive ? navItemActiveClass : ""}`}
          menuClassName="max-[640px]:left-1/2 max-[640px]:-translate-x-1/2 sm:left-0 sm:translate-x-0"
          label={
            <>
              <Icon name="calendar-plus" />
              <span>Đặt lịch</span>
              <Icon name="chev-d" className="size-4 max-[980px]:absolute max-[980px]:right-0.5 max-[980px]:top-1 max-[980px]:size-3" />
            </>
          }
        >
          <Link href={ROUTES.spaBooking} className={dropdownItemClass}>
            <Icon name="droplet" className="size-[18px] text-lagoon" />
            <span>
              Lịch spa
              <span className="block text-xs text-muted">Tắm, cắt tỉa, vệ sinh, gói chăm sóc</span>
            </span>
          </Link>
          <Link href={ROUTES.hotelBooking} className={dropdownItemClass}>
            <Icon name="bed" className="size-[18px] text-st-received" />
            <span>
              Lưu trú
              <span className="block text-xs text-muted">Gửi bé ở lại theo đêm</span>
            </span>
          </Link>
        </Dropdown>
        <Link
          href={ROUTES.appointments}
          aria-current={isUnder(pathname, ROUTES.appointments) ? "page" : undefined}
          className={`${navItemClass} ${isUnder(pathname, ROUTES.appointments) ? navItemActiveClass : ""}`}
        >
          <Icon name="note" />
          <NavLabel>Lịch hẹn</NavLabel>
        </Link>
      </nav>

      <div className="order-2 ml-auto flex items-center gap-2 min-[981px]:order-3">
        <NotificationBell active={notificationsActive} />
        <Dropdown
          align="right"
          buttonClassName="flex h-[42px] cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-control border border-line bg-white pl-1 pr-2.5 text-sm font-medium text-ink hover:border-control max-[860px]:gap-1 max-[860px]:pr-1.5"
          label={
            <>
              <span className="grid size-8 place-items-center rounded-full bg-apricot-100 text-apricot-700">
                <Icon name="user" />
              </span>
              <span className="max-[860px]:sr-only">Tài khoản</span>
              <Icon name="chev-d" className="size-4 text-muted" />
            </>
          }
        >
          <Link href={ROUTES.profile} className={dropdownItemClass}>
            <Icon name="user" />
            Hồ sơ cá nhân
          </Link>
          <Link href={ROUTES.history} className={dropdownItemClass}>
            <Icon name="history" />
            Lịch sử dịch vụ
          </Link>
          <div className="mx-1 my-1.5 h-px bg-line" />
          <button type="button" onClick={() => logout()} disabled={isLoggingOut} className={dropdownItemClass}>
            <Icon name="logout" />
            Đăng xuất
          </button>
        </Dropdown>
      </div>
    </>
  );
}

export function ActiveHeaderNav() {
  return <HeaderNav pathname={usePathname()} />;
}
