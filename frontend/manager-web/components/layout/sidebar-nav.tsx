"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";
import { usePendingCount } from "@/lib/queries/appointments";
import { ROUTES } from "@/lib/routes";

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  available?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: ROUTES.dashboard, label: "Tổng quan", icon: "dashboard", available: true },
  { href: ROUTES.appointments, label: "Lịch hẹn", icon: "list", available: true },
  { href: ROUTES.pending, label: "Chờ xác nhận", icon: "clipboard", available: true },
  { href: ROUTES.services, label: "Dịch vụ", icon: "scissors", available: true },
  { href: ROUTES.cages, label: "Chuồng & giá", icon: "grid", available: true },
  { href: ROUTES.staff, label: "Nhân viên", icon: "users", available: true },
  { href: ROUTES.workShifts, label: "Lịch làm việc", icon: "calendar" },
  { href: ROUTES.lockedCustomers, label: "Khách bị khóa", icon: "lock", available: true },
  { href: ROUTES.payments, label: "Thanh toán", icon: "wallet", available: true },
  { href: ROUTES.config, label: "Cấu hình", icon: "sliders" },
];

const itemClass = "flex h-10 shrink-0 items-center gap-3 whitespace-nowrap rounded-control px-3";

type SidebarNavProps = {
  pathname: string | null;
  pendingCount: number | null;
};

export function SidebarNav({ pathname, pendingCount }: SidebarNavProps) {
  const menu = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const nav = menu.current;
    if (!nav) return;
    function measure() {
      if (!nav) return;
      const left = nav.scrollLeft > 1;
      const right = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
      setEdges((old) => old.left === left && old.right === right ? old : { left, right });
    }
    function revealActive() {
      if (!nav) return;
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (active && nav.scrollWidth > nav.clientWidth) {
        const rect = active.getBoundingClientRect();
        const frame = nav.getBoundingClientRect();
        if (rect.left < frame.left) nav.scrollLeft += rect.left - frame.left;
        else if (rect.right > frame.right) nav.scrollLeft += rect.right - frame.right;
      }
      measure();
    }

    const resize = new ResizeObserver(revealActive);
    resize.observe(nav);
    for (const item of nav.children) resize.observe(item);
    nav.addEventListener("scroll", measure, { passive: true });
    revealActive();
    return () => {
      resize.disconnect();
      nav.removeEventListener("scroll", measure);
    };
  }, [pathname]);

  return (
    <>
      <nav
        ref={menu}
        aria-label="Menu quản lý"
        className="relative flex min-w-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3 pt-1 max-[980px]:flex-row max-[980px]:overflow-x-auto max-[980px]:p-2"
      >
        <p id="navigation-unavailable" className="sr-only">Chức năng chưa khả dụng.</p>
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || (
            item.href !== ROUTES.dashboard && pathname?.startsWith(`${item.href}/`)
          );
          const count = item.href === ROUTES.pending ? (pendingCount ?? 0) : 0;
          const content = (
            <>
              <Icon name={item.icon} />
              {item.label}
              {count > 0 && (
                <>
                  <span aria-hidden="true" className="ml-auto grid h-[22px] min-w-[22px] place-items-center rounded-label bg-apricot px-1.5 text-xs font-bold text-ink">
                    {count}
                  </span>
                  <span className="sr-only">, {count} lịch đang chờ</span>
                </>
              )}
            </>
          );

          // Chỉ bật liên kết khi trang đích tồn tại để menu không dẫn tới 404.
          if (!item.available) {
            return (
              <span
                key={item.href}
                role="link"
                aria-disabled="true"
                aria-describedby="navigation-unavailable"
                title="Chức năng chưa khả dụng"
                className={`${itemClass} cursor-not-allowed font-medium text-on-dark-muted`}
              >
                {content}
              </span>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`${itemClass} focus-visible:outline-apricot focus-visible:outline-offset-0 ${active ? "bg-lagoon-50 font-semibold text-lagoon-800 shadow-[inset_3px_0_var(--color-apricot)]" : "font-medium text-on-dark hover:bg-white/[.07] hover:text-white"}`}
            >
              {content}
            </Link>
          );
        })}
      </nav>
      {(edges.left || edges.right) && (
        <div className="hidden shrink-0 items-center border-l border-white/15 max-[980px]:flex">
          {(["left", "right"] as const).map((edge) => (
            <button
              key={edge}
              type="button"
              aria-label={edge === "left" ? "Xem mục trước" : "Xem mục tiếp theo"}
              className="grid h-11 w-6 place-items-center rounded-control hover:bg-white/10 focus-visible:outline-apricot disabled:invisible"
              disabled={!edges[edge]}
              onClick={() => {
                const nav = menu.current;
                if (nav) nav.scrollBy({ left: (edge === "left" ? -1 : 1) * nav.clientWidth * 0.8 });
              }}
            >
              <Icon name={edge === "left" ? "chev-l" : "chev-r"} className="size-4" />
            </button>
          ))}
        </div>
      )}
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
