"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";
import { usePendingCount } from "@/lib/queries/appointments";
import { ROUTES } from "@/lib/routes";

type NavItem = { href: string; label: string; icon: IconName };

const primary: NavItem[] = [
  { href: ROUTES.dashboard, label: "Tổng quan", icon: "dashboard" },
  { href: ROUTES.appointments, label: "Lịch hẹn", icon: "calendar" },
  { href: ROUTES.pending, label: "Chờ xác nhận", icon: "clipboard" },
  { href: ROUTES.payments, label: "Thanh toán", icon: "wallet" },
];

const more: NavItem[] = [
  { href: ROUTES.services, label: "Dịch vụ", icon: "scissors" },
  { href: ROUTES.cages, label: "Chuồng & giá", icon: "kennel" },
  { href: ROUTES.staff, label: "Nhân viên", icon: "users" },
  { href: ROUTES.workShifts, label: "Lịch làm việc", icon: "clock" },
  { href: ROUTES.customers, label: "Khách hàng", icon: "user" },
  { href: ROUTES.lockedCustomers, label: "Khóa đặt lịch", icon: "lock" },
  { href: ROUTES.config, label: "Cấu hình", icon: "sliders" },
];

const tabClass =
  "relative inline-flex min-h-11 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-control px-1.5 text-[11px] font-medium hover:bg-mist max-[370px]:px-0.5 md:py-1 md:max-lg:px-1 lg:px-2 lg:text-xs xl:px-1.5 2xl:flex-row 2xl:gap-1.5 2xl:px-2 2xl:text-[13px]";
const activeClass = "bg-mist font-semibold";

export function HeaderNav({ pathname, pendingCount }: { pathname: string | null; pendingCount: number | null }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const active = ({ href }: NavItem) => pathname === href || (href !== ROUTES.dashboard && pathname?.startsWith(`${href}/`));
  const selected = more.find(active);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <nav aria-label="Menu quản lý" className="flex items-center justify-around max-xl:order-last max-xl:w-full max-xl:border-t max-xl:border-line-soft max-xl:pt-1.5 xl:flex-1">
      {primary.map((item) => {
        const count = item.href === ROUTES.pending ? pendingCount ?? 0 : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active(item) ? "page" : undefined}
            className={`${tabClass} ${active(item) ? activeClass : ""}`}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
            {count > 0 && (
              <>
                <span aria-hidden="true" className="grid h-5 min-w-5 place-items-center rounded-full bg-apricot-50 px-1 text-xs font-semibold text-apricot-700 max-2xl:absolute max-2xl:top-0 max-2xl:left-[calc(50%+8px)] max-2xl:text-[10px]">
                  {count > 99 ? "99+" : count}
                </span>
                <span className="sr-only">, {count} lịch đang chờ</span>
              </>
            )}
          </Link>
        );
      })}
      <div
        ref={menu}
        className="relative md:contents"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            toggle.current?.focus();
          }
        }}
      >
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls="manager-more"
          onClick={() => setOpen(!open)}
          className={`${tabClass} min-w-11 cursor-pointer md:hidden ${selected || open ? activeClass : ""}`}
        >
          <Icon name="grid" />
          <span>Thêm</span>
        </button>
        <div
          id="manager-more"
          className={`md:contents max-md:absolute max-md:right-0 max-md:top-[calc(100%+8px)] max-md:max-h-[calc(100dvh-130px)] max-md:w-56 max-md:overflow-y-auto max-md:rounded-surface max-md:border max-md:border-line-soft max-md:bg-white max-md:p-2 max-md:shadow-lg ${open ? "" : "max-md:hidden"}`}
        >
          {more.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active(item) ? "page" : undefined}
              className={`${tabClass} max-md:flex max-md:flex-row max-md:justify-start max-md:gap-2.5 max-md:px-3 max-md:text-sm ${active(item) ? activeClass : ""}`}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function ActiveHeaderNav() {
  const pathname = usePathname();
  const { status } = useSession();
  const pending = usePendingCount({ enabled: status === "authenticated" });
  return <HeaderNav key={pathname} pathname={pathname} pendingCount={pending.data ?? null} />;
}
