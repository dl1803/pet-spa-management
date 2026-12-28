import type { ReactNode } from "react";
import { PawLogo } from "@/components/icons";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-mist px-4 py-8 max-sm:bg-white">
      <div className="w-full max-w-[488px] rounded-panel bg-white px-1 py-8 sm:p-12">
        <div className="mb-8 flex items-center justify-center gap-2 text-[19px] font-semibold">
          <PawLogo className="size-8 fill-ink" />
          Spa thú cưng
        </div>
        {children}
      </div>
    </main>
  );
}
