import type { ReactNode } from "react";
import { PawLogo } from "@/components/icons";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center bg-white px-5 py-10">
      <div className="mx-auto grid w-full max-w-[1080px] items-center justify-items-center gap-10 min-[901px]:grid-cols-2">
        <div
          aria-hidden="true"
          className="aspect-square w-full rounded-panel bg-[url(/petspa-portrait.webp)] bg-cover bg-center max-[900px]:hidden"
        />
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-2 text-[19px] font-semibold">
            <PawLogo className="size-8 fill-ink" />
            Spa thú cưng
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
