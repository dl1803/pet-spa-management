import Link from "next/link";
import { Suspense } from "react";
import { PawLogo } from "@/components/icons";
import { ROUTES } from "@/lib/routes";
import { HeaderAccount } from "./header-account";
import { ActiveHeaderNav, HeaderNav } from "./header-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line-soft bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-14 max-w-[1280px] flex-wrap items-center gap-y-1.5 px-3 py-1.5 min-[980px]:flex-nowrap min-[980px]:gap-5 min-[980px]:px-8">
        <Link href={ROUTES.dashboard} className="flex items-center gap-2.5 whitespace-nowrap text-[19px] font-semibold">
          <span className="grid size-[34px] place-items-center rounded-control bg-ink">
            <PawLogo className="size-5 fill-white" />
          </span>
          <span>Spa thú cưng<span className="sr-only"> Quản lý</span></span>
        </Link>
        <Suspense fallback={<HeaderNav pathname={null} pendingCount={null} />}>
          <ActiveHeaderNav />
        </Suspense>
        <HeaderAccount />
      </div>
    </header>
  );
}
