import Link from "next/link";
import { Suspense } from "react";
import { PawLogo } from "@/components/icons";
import { ROUTES } from "@/lib/routes";
import { ActiveHeaderNav, HeaderNav } from "./header-nav";

export function BrandMark() {
  return (
    <span className="grid size-[34px] shrink-0 place-items-center rounded-control bg-ink">
      <PawLogo className="size-5 fill-white" />
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line-soft bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-14 max-w-[1200px] flex-wrap items-center justify-between gap-y-1.5 px-3 py-1.5 min-[980px]:h-14 min-[980px]:flex-nowrap min-[980px]:justify-start min-[980px]:gap-7 min-[980px]:px-8 min-[980px]:py-0">
        <Link
          href={ROUTES.home}
          className="order-1 flex items-center gap-2.5 whitespace-nowrap text-[19px] font-semibold text-ink hover:text-ink"
        >
          <BrandMark />
          <span>Spa thú cưng</span>
        </Link>
        <Suspense fallback={<HeaderNav pathname={null} />}>
          <ActiveHeaderNav />
        </Suspense>
      </div>
    </header>
  );
}
