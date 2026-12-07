import Link from "next/link";
import { Suspense } from "react";
import { PawLogo } from "@/components/icons";
import { ROUTES } from "@/lib/routes";
import { ActiveHeaderNav, HeaderNav } from "./header-nav";

export function BrandMark() {
  return (
    <span className="grid size-[34px] shrink-0 place-items-center rounded-control bg-lagoon">
      <PawLogo className="size-5 fill-white" />
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-mist">
      <div className="mx-auto flex min-h-[60px] max-w-[1200px] flex-wrap items-center justify-between gap-y-1.5 px-3 py-1.5 min-[981px]:h-[68px] min-[981px]:flex-nowrap min-[981px]:justify-start min-[981px]:gap-7 min-[981px]:px-8 min-[981px]:py-0">
        <Link
          href={ROUTES.home}
          className="order-1 flex items-center gap-2.5 whitespace-nowrap text-base font-bold text-ink hover:text-ink max-[860px]:gap-0"
        >
          <BrandMark />
          <span className="max-[860px]:sr-only">Spa thú cưng</span>
        </Link>
        <Suspense fallback={<HeaderNav pathname={null} />}>
          <ActiveHeaderNav />
        </Suspense>
      </div>
    </header>
  );
}

