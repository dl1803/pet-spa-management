import Link from "next/link";
import { Suspense } from "react";
import { PawLogo } from "@/components/icons";
import type { StaffRole } from "@/lib/api/types";
import { ROUTES } from "@/lib/routes";
import { ActiveHeaderNav, HeaderNav } from "./header-nav";
import { onDarkFocusClass, onDarkMutedTextClass } from "./header-styles";

export function BrandMark() {
  return (
    <span className="grid size-[34px] shrink-0 place-items-center rounded-control bg-white">
      <PawLogo className="size-5 fill-lagoon-700" />
    </span>
  );
}

type SiteHeaderProps = {
  role: StaffRole | null;
  accountName?: string | null;
  pending?: boolean;
  unreadNotifications?: number | null;
  onLogout?: () => void;
};

export function SiteHeader({ role, accountName, pending, unreadNotifications, onLogout }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-chrome text-white">
      <div className="mx-auto flex min-h-16 max-w-[1320px] items-center gap-5 px-6 max-[1180px]:flex-wrap max-[1180px]:gap-x-3 max-[1180px]:gap-y-1 max-[1180px]:px-3 max-[1180px]:py-2">
        <Link
          href={ROUTES.home}
          className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg text-base font-bold text-white hover:text-white max-[640px]:gap-0 ${onDarkFocusClass}`}
        >
          <BrandMark />
          <span className="max-[640px]:sr-only">
            Spa thú cưng
            <small className={`block text-[11px] font-medium leading-[14px] ${onDarkMutedTextClass} max-[980px]:hidden`}>
              Web nhân viên
            </small>
          </span>
        </Link>
        <Suspense fallback={<HeaderNav pathname={null} role={role} accountName={accountName} pending={pending} unreadNotifications={unreadNotifications} onLogout={onLogout} />}>
          <ActiveHeaderNav role={role} accountName={accountName} pending={pending} unreadNotifications={unreadNotifications} onLogout={onLogout} />
        </Suspense>
      </div>
    </header>
  );
}
