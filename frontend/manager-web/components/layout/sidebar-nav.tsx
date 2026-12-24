"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";
import { usePendingCount } from "@/lib/queries/appointments";
import { ROUTES } from "@/lib/routes";

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
};

const NAV_ITEMS: NavItem[] = [
  { href: ROUTES.dashboard, label: "Tổng quan", icon: "dashboard" },
  { href: ROUTES.appointments, label: "Lịch hẹn", icon: "list" },
  { href: ROUTES.pending, label: "Chờ xác nhận", icon: "clipboard" },
  { href: ROUTES.services, label: "Dịch vụ", icon: "scissors" },
  { href: ROUTES.cages, label: "Chuồng & giá", icon: "grid" },
  { href: ROUTES.staff, label: "Nhân viên", icon: "users" },
  { href: ROUTES.workShifts, label: "Lịch làm việc", icon: "calendar" },
  { href: ROUTES.lockedCustomers, label: "Khách bị khóa", icon: "lock" },
  { href: ROUTES.payments, label: "Thanh toán", icon: "wallet" },
  { href: ROUTES.config, label: "Cấu hình", icon: "sliders" },
];

const itemClass = "flex min-h-11 shrink-0 items-center gap-3 rounded-control px-3 py-2 max-sm:gap-2 max-sm:px-2 max-sm:text-[13px]";

type SidebarNavProps = {
  pathname: string | null;
  pendingCount: number | null;
};

export function SidebarNav({ pathname, pendingCount }: SidebarNavProps) {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <button
        type="button"
        ref={toggleRef}
        aria-expanded={expanded}
        aria-controls="manager-nav"
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-11 items-center gap-2 border-t border-line-soft px-5 font-medium min-[980px]:hidden"
      >
        Menu quản lý
        {!!pendingCount && !expanded && <span className="text-xs text-apricot-700">{pendingCount} lịch chờ</span>}
        <Icon name="chev-d" className={expanded ? "ml-auto size-4 rotate-180" : "ml-auto size-4"} />
      </button>
      <nav
        id="manager-nav"
        onKeyDown={(event) => {
          if (event.key === "Escape" && expanded) {
            setExpanded(false);
            toggleRef.current?.focus();
          }
        }}
        aria-label="Menu quản lý"
        className={`flex min-w-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3 pt-2 max-[980px]:grid-cols-2 sm:max-[980px]:grid-cols-3 ${expanded ? "max-[980px]:grid" : "max-[980px]:hidden"}`}
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || (
            item.href !== ROUTES.dashboard && pathname?.startsWith(`${item.href}/`)
          );
          const count = item.href === ROUTES.pending ? (pendingCount ?? 0) : 0;
          const content = (
            <>
              <Icon name={item.icon} className="size-[18px] max-[980px]:size-4" />
              <span>{item.label}</span>
              {count > 0 && (
                <>
                  <span aria-hidden="true" className="ml-auto grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-full bg-apricot-50 px-1.5 text-xs font-semibold text-apricot-700 max-[980px]:px-1 max-[980px]:text-[10px]">
                    {count}
                  </span>
                  <span className="sr-only">, {count} lịch đang chờ</span>
                </>
              )}
            </>
          );

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setExpanded(false)}
              aria-current={active ? "page" : undefined}
              className={`${itemClass} focus-visible:outline-offset-0 ${active ? "bg-mist font-semibold text-lagoon" : "font-medium text-ink hover:bg-oat"}`}
            >
              {content}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function ActiveSidebarNav({ pendingCount }: { pendingCount?: number | null }) {
  const pathname = usePathname();
  const { status } = useSession();
  const livePending = usePendingCount({ enabled: pendingCount === undefined && status === "authenticated" });
  const resolvedCount = pendingCount !== undefined ? pendingCount : (livePending.data ?? null);
  return <SidebarNav pathname={pathname} pendingCount={resolvedCount} />;
}
