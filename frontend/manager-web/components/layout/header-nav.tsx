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
  { href: ROUTES.appointments, label: "Lịch hẹn", icon: "list" },
  { href: ROUTES.pending, label: "Chờ xác nhận", icon: "clipboard" },
  { href: ROUTES.payments, label: "Thanh toán", icon: "wallet" },
];

const more: NavItem[] = [
  { href: ROUTES.services, label: "Dịch vụ", icon: "scissors" },
  { href: ROUTES.cages, label: "Chuồng & giá", icon: "grid" },
  { href: ROUTES.staff, label: "Nhân viên", icon: "users" },
  { href: ROUTES.workShifts, label: "Lịch làm việc", icon: "calendar" },
  { href: ROUTES.lockedCustomers, label: "Khách bị khóa", icon: "lock" },
  { href: ROUTES.config, label: "Cấu hình", icon: "sliders" },
];

const tabClass = "relative inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[13px] hover:bg-mist max-[980px]:h-11 max-[980px]:flex-col max-[980px]:gap-0.5 max-[980px]:px-1.5 max-[980px]:text-xs max-[370px]:px-0.5";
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
    <nav aria-label="Menu quản lý" className="flex items-center gap-1 font-medium max-[980px]:order-last max-[980px]:w-full max-[980px]:justify-around max-[980px]:border-t max-[980px]:border-line-soft max-[980px]:pt-1.5 max-[370px]:gap-0">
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
                <span aria-hidden="true" className="grid h-5 min-w-5 place-items-center rounded-full bg-apricot-50 px-1 text-xs font-semibold text-apricot-700 max-[980px]:absolute max-[980px]:top-0 max-[980px]:left-[calc(50%+8px)] max-[980px]:text-[10px]">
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
        className="relative"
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
          className={`${tabClass} min-w-11 cursor-pointer ${selected || open ? activeClass : ""}`}
        >
          <Icon name={selected?.icon ?? "grid"} />
          <span>Thêm</span>
          <Icon name="chev-d" className={`size-4 max-[980px]:hidden ${open ? "rotate-180" : ""}`} />
        </button>
        <div
          id="manager-more"
          hidden={!open}
          className="absolute right-0 top-[calc(100%+8px)] max-h-[calc(100dvh-130px)] w-56 overflow-y-auto rounded-surface border border-line-soft bg-white p-2 shadow-lg"
        >
          {more.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active(item) ? "page" : undefined}
              className={`flex min-h-11 items-center gap-2.5 rounded-control px-3 hover:bg-mist ${active(item) ? activeClass : ""}`}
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
