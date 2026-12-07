import Link from "next/link";
import { Suspense } from "react";
import { PawLogo } from "@/components/icons";
import { ROUTES } from "@/lib/routes";
import { SidebarAccount } from "./sidebar-account";
import { ActiveSidebarNav, SidebarNav } from "./sidebar-nav";

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-62 flex-col bg-lagoon-800 text-on-dark max-[980px]:static max-[980px]:w-auto max-[980px]:flex-row max-[980px]:flex-wrap max-[980px]:justify-between">
      <Link
        href={ROUTES.dashboard}
        className="flex shrink-0 items-center gap-2.5 whitespace-nowrap px-5 pb-4 pt-[18px] text-base font-bold text-white focus-visible:outline-apricot focus-visible:outline-offset-0 max-[980px]:px-3 max-[980px]:py-2"
      >
        <span className="grid size-[34px] shrink-0 place-items-center rounded-control bg-white">
          <PawLogo className="size-5 fill-lagoon-800" />
        </span>
        <span className="max-[640px]:sr-only">
          Spa thú cưng
          <small className="block text-[11px] font-medium leading-[14px] text-on-dark-muted">Web quản lý</small>
        </span>
      </Link>
      <div className="flex min-h-0 min-w-0 flex-1 max-[980px]:order-last max-[980px]:basis-full">
        <Suspense fallback={<SidebarNav pathname={null} pendingCount={null} />}>
          <ActiveSidebarNav />
        </Suspense>
      </div>
      <SidebarAccount />
    </aside>
  );
}
